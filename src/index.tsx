import React, { useEffect, useMemo, useState } from 'react';

function Icon({ size = 16, strokeWidth = 2, children, style }: { size?: number; strokeWidth?: number; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', ...style }}
    >
      {children}
    </svg>
  );
}

const Pencil = (p: any) => (
  <Icon {...p}>
    <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    <path d="m15 5 4 4" />
  </Icon>
);

const Undo2 = (p: any) => (
  <Icon {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" />
  </Icon>
);

const HardDriveUpload = (p: any) => (
  <Icon {...p}>
    <path d="M10 18h.01" />
    <path d="M12 2v8" />
    <rect x="2" y="14" width="20" height="8" rx="2" />
    <path d="M6 18h.01" />
    <path d="m15 5-3-3-3 3" />
  </Icon>
);

const RefreshCw = (p: any) => (
  <Icon {...p}>
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </Icon>
);

const SquareCheck = (p: any) => (
  <Icon {...p}>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="m16 9-5.5 5.5L8 12" />
  </Icon>
);

const BadgeCheck = (p: any) => (
  <Icon {...p}>
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76" />
    <path d="m16 9-5.5 5.5L8 12" />
  </Icon>
);

const Square = (p: any) => (
  <Icon {...p}>
    <rect width="18" height="18" x="3" y="3" rx="2" />
  </Icon>
);

import { hostFrameStyle } from './host-style';

const { pluginFetch } = (window as any).__HS_SDK__ || {};

const VERSION = '1.0.42';
const OVERRIDES_KEY = 'hs-maintenance-overrides-v1';
const LAST_BACKUP_KEY = 'hs-maintenance-lastbackup-v1';
const NOTE_TASK_KEY = 'hs-maintenance-note-task-id';
const NOTES_PROJECT_KEY = 'hs-maintenance-notes-project-id';

interface Item {
  key: string;
  description: string;
  lastCompleted: Date | null;
  group: string;
  targetMs: number | null;
  image: string | null;
  imageColor: string | null;
  imageStrokeScale: number | null;
}

function itemKey(group: string, description: string) {
  return `${group}\0${description}`;
}


function resolveAsset(raw: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:') || s.startsWith('/api/')) return s;
  const path = s.replace(/^\/+/, '');
  const encoded = path.split('/').map((seg) => encodeURIComponent(seg)).join('/');
  return `/api/plugins/asset/maintenance/${encoded}`;
}

function parseItems(raw: string, globalDuration: number, globalUnit: string): Item[] {
  const lines = String(raw || '').replace(/\r/g, '').split('\n');
  const items: Item[] = [];
  let currentGroup = '';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      currentGroup = trimmed.replace(/^#+\s*/, '').trim();
      continue;
    }

    const parts = trimmed.split('|').map((p) => p.trim());
    const description = parts[0] || '';
    if (!description) continue;

    let lastCompleted: Date | null = null;
    if (parts[1]) {
      const d = new Date(parts[1]);
      if (!isNaN(d.getTime())) lastCompleted = d;
    }

    let targetMs: number | null = null;
    if (parts[2]) {
      const m = parts[2].match(/^(\d+(?:\.\d+)?)\s*([dh])?$/i);
      if (m) {
        const n = Number(m[1]);
        const u = (m[2] || 'd').toLowerCase();
        targetMs = u === 'h' ? n * 3600000 : n * 86400000;
      }
    }

    if (targetMs == null && globalDuration > 0) {
      targetMs = globalUnit === 'hours' ? globalDuration * 3600000 : globalDuration * 86400000;
    }

    let image: string | null = null;
    for (const p of parts.slice(2)) {
      if (!p) continue;
      if (/^(\d+(?:\.\d+)?)\s*[dh]?$/i.test(p)) continue;
      if (/\.(png|svg|jpe?g|webp|gif)(\?.*)?$/i.test(p) || p.startsWith('http') || p.startsWith('data:') || p.startsWith('/')) {
        image = p;
        break;
      }
    }

    items.push({
      key: itemKey(currentGroup, description),
      description,
      lastCompleted,
      group: currentGroup,
      targetMs,
      image,
      imageColor: null,
      imageStrokeScale: null,
    });
  }

  return items;
}

function parseIconList(raw: string): { path: string; color: string | null; strokeScale: number | null }[] {
  return String(raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      const path = parts[0] || '';
      let color: string | null = null;
      let strokeScale: number | null = null;
      for (const p of parts.slice(1)) {
        if (!p) continue;
        if (!color && (p.startsWith('#') || p.startsWith('rgb') || p.startsWith('hsl'))) {
          color = p;
          continue;
        }
        const m = p.match(/^(\d+(?:\.\d+)?)\s*%?$/);
        if (m && strokeScale == null) {
          strokeScale = Number(m[1]) / 100;
        }
      }
      return { path, color, strokeScale };
    });
}

function transformSvg(svgText: string, color: string | null, strokeScale: number | null): string {
  if (!svgText) return svgText;
  let s = svgText;
  const doScale = strokeScale != null && strokeScale > 0 && Math.abs(strokeScale - 1) > 0.001;
  const scaleNum = (num: string, unit: string) => {
    const n = parseFloat(num);
    if (!isFinite(n) || !doScale) return num + (unit || '');
    return `${(n * (strokeScale as number)).toFixed(4).replace(/\.?0+$/, '')}${unit || ''}`;
  };

  // Rewrite every style attribute: recolor fill/stroke and scale stroke-width together
  s = s.replace(/style="([^"]*)"/gi, (_m, styles) => {
    const parts = String(styles)
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((decl) => {
        const cm = decl.match(/^(fill|stroke)\s*:\s*(.+)$/i);
        if (cm && color) {
          const prop = cm[1].toLowerCase();
          const val = cm[2].trim().toLowerCase();
          if (val === 'none' || val === 'transparent') return decl;
          return `${prop}:${color}`;
        }
        const sm = decl.match(/^stroke-width\s*:\s*([0-9.]+)([a-z%]*)$/i);
        if (sm && doScale) {
          return `stroke-width:${scaleNum(sm[1], sm[2])}`;
        }
        return decl;
      });
    return parts.length ? `style="${parts.join(';')}"` : '';
  });

  if (color) {
    s = s.replace(/\s(fill|stroke)="(?!none\b|transparent\b)[^"]*"/gi, (_m, prop) => ` ${prop}="${color}"`);
    s = s.replace(/\s(fill|stroke)='(?!none\b|transparent\b)[^']*'/gi, (_m, prop) => ` ${prop}='${color}'`);
    s = s.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
      if (/\bfill=/.test(attrs)) return `<svg${attrs}>`;
      return `<svg${attrs} fill="${color}" stroke="${color}">`;
    });
  }

  if (doScale) {
    s = s.replace(/stroke-width="([0-9.]+)([a-z%]*)"/gi, (_m, num, unit) => `stroke-width="${scaleNum(num, unit)}"`);
    s = s.replace(/stroke-width='([0-9.]+)([a-z%]*)'/gi, (_m, num, unit) => `stroke-width='${scaleNum(num, unit)}'`);
  }

  return s;
}

function decodeDataUrl(url: string): string | null {
  if (!url.startsWith('data:')) return null;
  const comma = url.indexOf(',');
  if (comma < 0) return null;
  const meta = url.slice(0, comma);
  const data = url.slice(comma + 1);
  try {
    if (/;base64/i.test(meta)) {
      return atob(data);
    }
    return decodeURIComponent(data);
  } catch {
    return null;
  }
}

function formatDate(d: Date | null): string {
  if (!d) return '\u2014';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSince(d: Date | null, now: Date): string {
  if (!d) return '_d';
  const diff = now.getTime() - d.getTime();
  if (diff < 3600000) return 'now';
  if (diff < 0) return 'now';
  const hours = Math.floor(diff / 3600000);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(diff / 86400000);
  return `${days}d`;
}

function formatTime(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

type RGBA = { r: number; g: number; b: number; a: number };

function parseColor(input: string): RGBA {
  const s = String(input || '').trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };

  const hex = s.replace('#', '');
  if (/^[0-9a-f]{3}$/.test(hex) || /^[0-9a-f]{6}$/.test(hex) || /^[0-9a-f]{8}$/.test(hex)) {
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/);
  if (m) {
    return {
      r: Math.min(255, Math.max(0, Number(m[1]))),
      g: Math.min(255, Math.max(0, Number(m[2]))),
      b: Math.min(255, Math.max(0, Number(m[3]))),
      a: m[4] != null ? Math.min(1, Math.max(0, Number(m[4]))) : 1,
    };
  }

  return { r: 0, g: 0, b: 0, a: 0 };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function hexWithOpacity(hex: string, opacity: number): string {
  const c = parseColor(hex);
  const a = Math.min(1, Math.max(0, Number(opacity) || 0));
  if (a <= 0.001) return 'transparent';
  if (a >= 0.999) return `rgb(${c.r}, ${c.g}, ${c.b})`;
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a.toFixed(3)})`;
}

function mixColor(c0: string, c100: string, t: number): string {
  const a = parseColor(c0);
  const b = parseColor(c100);
  const tt = Math.min(1, Math.max(0, t));
  const r = Math.round(lerp(a.r, b.r, tt));
  const g = Math.round(lerp(a.g, b.g, tt));
  const bl = Math.round(lerp(a.b, b.b, tt));
  const alpha = lerp(a.a, b.a, tt);
  if (alpha <= 0.001) return 'transparent';
  if (alpha >= 0.999) return `rgb(${r}, ${g}, ${bl})`;
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

function agePercent(item: Item, now: Date): number {
  if (!item.lastCompleted || !item.targetMs || item.targetMs <= 0) return 0;
  const elapsed = now.getTime() - item.lastCompleted.getTime();
  if (elapsed <= 0) return 0;
  return elapsed / item.targetMs;
}

function readOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeOverrides(overrides: Record<string, string>) {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {}
}

function readLastBackup(): Date | null {
  try {
    const raw = localStorage.getItem(LAST_BACKUP_KEY);
    return raw ? new Date(raw) : null;
  } catch {
    return null;
  }
}

function writeLastBackup(d: Date) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, d.toISOString());
  } catch {}
}


function ItemIcon({ raw, color, strokeScale }: { raw: string; color?: string | null; strokeScale?: number | null }) {
  const url = resolveAsset(raw);
  const [src, setSrc] = React.useState<string | null>(url);
  React.useEffect(() => {
    if (!url) { setSrc(null); return; }
    setSrc(url);

    const isSvg = url.toLowerCase().includes('.svg') || url.startsWith('data:image/svg');
    if (!isSvg) return;

    let revoked: string | null = null;
    let cancelled = false;

    const apply = (text: string) => {
      if (cancelled || !text.includes('<svg')) return;
      const final = (color || strokeScale != null) ? transformSvg(text, color || null, strokeScale ?? null) : text;
      const blob = new Blob([final], { type: 'image/svg+xml' });
      revoked = URL.createObjectURL(blob);
      setSrc(revoked);
    };

    if (url.startsWith('data:')) {
      const text = decodeDataUrl(url);
      if (text) apply(text);
      return () => {
        cancelled = true;
        if (revoked) URL.revokeObjectURL(revoked);
      };
    }

    (async () => {
      try {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) return;
        const text = await res.text();
        apply(text);
      } catch {}
    })();

    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [url, color, strokeScale]);
  if (!src) return null;
  return <img src={src} alt="" style={{ width: 28, height: 28, objectFit: 'contain', flexShrink: 0 }} />;
}

export default function MaintenanceList({ config = {}, style = {} }: { config?: any; style?: any }) {
  const {
    title = 'Maintenance',
    items: itemsRaw = '',
    targetDuration = 30,
    targetUnit = 'days',
    color0Hex = '#ffffff',
    color0Opacity = 0,
    colorMidHex = '#f59e0b',
    colorMidOpacity = 0,
    colorMidAt = 50,
    color100Hex = '#7f1d1d',
    color100Opacity = 0.75,
    colorNoneHex = '#ffffff',
    colorNoneOpacity = 0,
    showDaysSince = false,
    showPercent = false,
    hideItemText = false,
    icons: iconsRaw = '',
    iconColor = '',
    strokeWidthPercent = 100,
  } = config;

  const [now, setNow] = useState(() => new Date());
  const [overrides, setOverrides] = useState<Record<string, string>>(() => readOverrides());
  const [lastBackup, setLastBackup] = useState<Date | null>(() => readLastBackup());
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [undoStack, setUndoStack] = useState<{ key: string; prev: string | null; at: number }[]>([]);
  const backupTimer = React.useRef<number | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDays, setEditDays] = useState(0);
  const [editHours, setEditHours] = useState(0);

  useEffect(() => {
    pullFromTickTick();
    const id = setInterval(() => {
      setNow(new Date());
      pullFromTickTick();
    }, 60 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (undoStack.length === 0) return;
    const t = setInterval(() => {
      const cutoff = Date.now() - 5 * 60 * 1000;
      setUndoStack((s) => s.filter((u) => u.at > cutoff));
    }, 15000);
    return () => clearInterval(t);
  }, [undoStack.length]);

  const items = useMemo(() => {
    const iconList = parseIconList(iconsRaw);
    const base = parseItems(itemsRaw, Number(targetDuration) || 0, String(targetUnit));
    let iconIdx = 0;
    const withIcons = base.map((item) => {
      if (!item.image && iconIdx < iconList.length) {
        const entry = iconList[iconIdx++];
        const color = entry.color || (iconColor ? String(iconColor).trim() : null);
        const scale = entry.strokeScale != null ? entry.strokeScale : (Number(strokeWidthPercent) || 100) / 100;
        return { ...item, image: entry.path, imageColor: color, imageStrokeScale: scale };
      }
      const color = item.imageColor || (iconColor ? String(iconColor).trim() : null);
      const scale = item.imageStrokeScale != null ? item.imageStrokeScale : (Number(strokeWidthPercent) || 100) / 100;
      if (color || scale !== 1) {
        return { ...item, imageColor: color, imageStrokeScale: scale };
      }
      return item;
    });
    const withOverrides = withIcons.map((item) => {
      const iso = overrides[item.key];
      if (iso) {
        const d = new Date(iso);
        if (!isNaN(d.getTime())) return { ...item, lastCompleted: d };
      }
      return item;
    });
    withOverrides.sort((a, b) => {
      if (!a.lastCompleted && !b.lastCompleted) return 0;
      if (!a.lastCompleted) return 1;
      if (!b.lastCompleted) return -1;
      return b.lastCompleted.getTime() - a.lastCompleted.getTime();
    });
    return withOverrides;
  }, [itemsRaw, targetDuration, targetUnit, overrides, iconsRaw]);


  const findNotesProject = async (): Promise<string | null> => {
    try {
      const cached = localStorage.getItem(NOTES_PROJECT_KEY);
      if (cached) return cached;
    } catch {}
    if (!pluginFetch) {
      setSyncStatus('no token');
      return null;
    }
    try {
      const res = await pluginFetch('ticktick', {
        url: 'https://api.ticktick.com/open/v1/project',
        secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
      });
      if (!res || !res.ok) {
        setSyncStatus('no token');
        return null;
      }
      const projects = await res.json();
      const notes = (Array.isArray(projects) ? projects : []).find((p: any) => {
        const name = String(p.name || '').trim().toLowerCase().replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
        return name === 'notes';
      });
      if (notes && notes.id) {
        try { localStorage.setItem(NOTES_PROJECT_KEY, notes.id); } catch {}
        setSyncStatus('');
        return notes.id;
      }
      setSyncStatus('no Notes list');
    } catch {
      setSyncStatus('sync error');
    }
    return null;
  };

  const formatOverrides = (map: Record<string, string>): string => {
    const lines: string[] = [];
    const now = new Date();
    lines.push(`Updated ${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`);
    lines.push('');
    const byGroup: Record<string, { desc: string; date: string }[]> = {};
    for (const [key, iso] of Object.entries(map)) {
      const [group, desc] = key.split('\0');
      const d = new Date(iso);
      const dateStr = isNaN(d.getTime())
        ? iso
        : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
      const g = group || '(ungrouped)';
      if (!byGroup[g]) byGroup[g] = [];
      byGroup[g].push({ desc: desc || key, date: dateStr });
    }
    for (const [group, items] of Object.entries(byGroup)) {
      if (group !== '(ungrouped)') lines.push(`# ${group}`);
      for (const it of items) lines.push(`${it.desc} — ${it.date}`);
      lines.push('');
    }
    return lines.join('\n').trim();
  };

  const parseOverrides = (content: string): Record<string, string> => {
    const map: Record<string, string> = {};
    let group = '';
    for (const raw of String(content || '').split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('Updated ')) continue;
      if (line.startsWith('#')) {
        group = line.replace(/^#+\s*/, '').trim();
        continue;
      }
      const m = line.match(/^(.+?)\s*[—–-]\s*(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?\s*$/);
      if (m) {
        const desc = m[1].trim();
        const when = m[3] ? `${m[2]}T${m[3]}` : `${m[2]}T12:00:00`;
        const d = new Date(when);
        if (!isNaN(d.getTime())) {
          map[`${group}\0${desc}`] = d.toISOString();
        }
      }
    }
    return map;
  };

  const pullFromTickTick = async () => {
    if (!pluginFetch) {
      setSyncStatus('no token');
      return;
    }
    try {
      const projectId = await findNotesProject();
      if (!projectId) return;
      const res = await pluginFetch('ticktick', {
        url: `https://api.ticktick.com/open/v1/project/${encodeURIComponent(projectId)}/data`,
        secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
      });
      if (!res || !res.ok) {
        setSyncStatus('pull failed');
        return;
      }
      recordBackup();
      setSyncStatus('');
      const data = await res.json();
      const tasks = data.tasks || data || [];
      const note = (Array.isArray(tasks) ? tasks : []).find(
        (t: any) => String(t.title || '').trim().toLowerCase() === 'maintenance overrides'
      );
      if (!note || !note.content) return;
      try { localStorage.setItem(NOTE_TASK_KEY, note.id); } catch {}
      const remote = parseOverrides(note.content);
      if (Object.keys(remote).length === 0) return;
      setOverrides(remote);
      writeOverrides(remote);
    } catch {
      setSyncStatus('pull failed');
    }
  };

  const recordBackup = () => {
    const d = new Date();
    setLastBackup(d);
    writeLastBackup(d);
  };

  const backupToTickTick = async (map: Record<string, string>) => {
    if (!pluginFetch) {
      setSyncStatus('no token');
      return;
    }
    try {
      const content = formatOverrides(map);
      const title = 'Maintenance overrides';
      const projectId = await findNotesProject();
      if (!projectId) return;
      let taskId = null;
      try { taskId = localStorage.getItem(NOTE_TASK_KEY); } catch {}

      const body: any = { title, content };
      if (projectId) body.projectId = projectId;

      if (taskId) {
        body.id = taskId;
        const res = await pluginFetch('ticktick', {
          url: `https://api.ticktick.com/open/v1/task/${encodeURIComponent(taskId)}`,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
          payload: JSON.stringify(body),
        });
        if (res && res.ok) {
          recordBackup();
          setSyncStatus('');
          return;
        }
      }

      const res = await pluginFetch('ticktick', {
        url: 'https://api.ticktick.com/open/v1/task',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
        payload: JSON.stringify(body),
      });
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.id) {
          try { localStorage.setItem(NOTE_TASK_KEY, data.id); } catch {}
        }
        recordBackup();
        setSyncStatus('');
      } else {
        setSyncStatus('push failed');
      }
    } catch {
      setSyncStatus('push failed');
    }
  };

  const applyOverride = (key: string, date: Date | null, label: string) => {
    const prev = overrides[key] || null;
    const next = { ...overrides };
    if (date) next[key] = date.toISOString();
    else delete next[key];
    setOverrides(next);
    writeOverrides(next);
    setNow(new Date());
    if (backupTimer.current) clearTimeout(backupTimer.current);
    backupTimer.current = window.setTimeout(() => backupToTickTick(next), 60 * 1000);
    setUndoStack((s) => [{ key, prev, at: Date.now() }, ...s].slice(0, 5));
  };

  const markToday = (item: Item) => {
    const completedToday = item.lastCompleted &&
      item.lastCompleted.toDateString() === new Date().toDateString();
    // Toggle today only. Clearing falls back to the configured past date (or none).
    applyOverride(item.key, completedToday ? null : new Date(), item.description);
  };

  const applyEdit = (item: Item) => {
    const offsetMs = (Number(editDays) || 0) * 86400000 + (Number(editHours) || 0) * 3600000;
    const d = new Date(Date.now() - offsetMs);
    applyOverride(item.key, d, item.description);
    setEditingKey(null);
  };

  const doUndo = () => {
    setUndoStack((s) => {
      if (s.length === 0) return s;
      const [top, ...rest] = s;
      const next = { ...overrides };
      if (top.prev) next[top.key] = top.prev;
      else delete next[top.key];
      setOverrides(next);
      writeOverrides(next);
      setNow(new Date());
      if (backupTimer.current) clearTimeout(backupTimer.current);
      backupTimer.current = window.setTimeout(() => backupToTickTick(next), 60 * 1000);
      return rest;
    });
  };

  const frame = hostFrameStyle(style);

  return (
    <div style={{ ...frame, display: 'flex', flexDirection: 'column', fontFamily: frame.fontFamily || 'Jost, system-ui, sans-serif', position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.6em', flexShrink: 0 }}>
        <div style={{ fontSize: '1.35em', fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', containerType: 'inline-size' }}>
        {items.length === 0 ? (
          <div style={{ opacity: 0.6, fontSize: '0.95em' }}>No items configured.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35em' }}>
            {items.map((item, idx) => {
              const pct = agePercent(item, now);
              const colorT = Math.min(1, pct);
              let background;
              if (!item.lastCompleted) {
                background = hexWithOpacity(colorNoneHex, Number(colorNoneOpacity));
              } else {
                const c0 = hexWithOpacity(color0Hex, Number(color0Opacity));
                const c100 = hexWithOpacity(color100Hex, Number(color100Opacity));
                const midOp = Number(colorMidOpacity) || 0;
                if (midOp > 0.001) {
                  const midAt = Math.min(0.99, Math.max(0.01, (Number(colorMidAt) || 50) / 100));
                  const cMid = hexWithOpacity(colorMidHex, midOp);
                  if (colorT <= midAt) {
                    background = mixColor(c0, cMid, colorT / midAt);
                  } else {
                    background = mixColor(cMid, c100, (colorT - midAt) / (1 - midAt));
                  }
                } else {
                  background = mixColor(c0, c100, colorT);
                }
              }
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroup = item.group && item.group !== prevGroup;
              const isEditing = editingKey === item.key;
              return (
                <React.Fragment key={item.key}>
                  {showGroup && (
                    <div style={{ fontSize: '0.75em', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.55, marginTop: idx === 0 ? 0 : '0.8em', marginBottom: '0.2em' }}>
                      {item.group}
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.6em',
                      padding: '0.45em 0.65em',
                      borderRadius: '0.35em',
                      fontSize: '0.95em',
                      lineHeight: 1.25,
                      background,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '0.45em', overflow: 'hidden' }}>
                      {item.image && <ItemIcon raw={item.image} color={item.imageColor} strokeScale={item.imageStrokeScale} />}
                      {!hideItemText && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.description}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4em', flexShrink: 0 }}>
                      {(() => {
                        const recent = item.lastCompleted && (now.getTime() - item.lastCompleted.getTime()) < 86400000;
                        const Icon = !item.lastCompleted ? Square : (pct >= 0.5 ? Square : (recent ? BadgeCheck : SquareCheck));
                        return (
                          <button
                            onClick={() => markToday(item)}
                            title="Mark done today"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'inherit',
                              cursor: 'pointer',
                              padding: 0,
                              margin: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 28,
                              height: 28,
                              flexShrink: 0,
                              opacity: 0.85,
                              lineHeight: 0,
                            }}
                          >
                            <Icon size={22} strokeWidth={2.2} style={{ display: 'block' }} />
                          </button>
                        );
                      })()}
                      {showPercent && (
                        <span style={{ fontVariantNumeric: 'tabular-nums', minWidth: '3em', textAlign: 'right', opacity: 0.9 }}>
                          {item.lastCompleted ? `${Math.round(pct * 100)}%` : '_%'}
                        </span>
                      )}
                      {showPercent && (
                        <span style={{ opacity: 0.4, width: '1.2em', textAlign: 'center', flexShrink: 0 }}>|</span>
                      )}
                      <span style={{ fontVariantNumeric: 'tabular-nums', opacity: pct < 0.15 ? 0.75 : 1, minWidth: showDaysSince ? '2.6em' : '5.6em', textAlign: 'left' }}>
                        {showDaysSince ? formatSince(item.lastCompleted, now) : formatDate(item.lastCompleted)}
                      </span>
                      <button
                        onClick={() => {
                          setEditingKey(isEditing ? null : item.key);
                          setEditDays(0);
                          setEditHours(0);
                        }}
                        title="Edit last completed"
                        style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: '0.1em', display: 'flex', opacity: 0.7 }}
                      >
                        <Pencil size={14} />
                      </button>
                    </div>
                  </div>
                  {isEditing && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4em', padding: '0.3em 0.65em 0.5em', fontSize: '0.85em' }}>
                      <span style={{ opacity: 0.7 }}>Ago:</span>
                      <input
                        type="number"
                        min={0}
                        value={editDays}
                        onChange={(e) => setEditDays(Number(e.target.value))}
                        style={{ width: '3.2em', padding: '0.15em 0.3em', borderRadius: '0.2em', border: '1px solid currentColor', background: 'transparent', color: 'inherit' }}
                      />
                      <span>d</span>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={editHours}
                        onChange={(e) => setEditHours(Number(e.target.value))}
                        style={{ width: '3.2em', padding: '0.15em 0.3em', borderRadius: '0.2em', border: '1px solid currentColor', background: 'transparent', color: 'inherit' }}
                      />
                      <span>h</span>
                      <button
                        onClick={() => applyEdit(item)}
                        style={{ marginLeft: '0.4em', padding: '0.2em 0.6em', borderRadius: '0.25em', border: '1px solid currentColor', background: 'transparent', color: 'inherit', cursor: 'pointer' }}
                      >
                        Set
                      </button>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4, fontSize: '10px', lineHeight: 1.2, opacity: 0.4, flexShrink: 0, userSelect: 'none' }}>
        <span style={{ pointerEvents: 'none' }}>v{VERSION}</span>
        <span style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: 8 }}>
          {undoStack.length > 0 && (
            <button
              onClick={doUndo}
              title="Undo"
              style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: '0.1em', display: 'flex', opacity: 0.9 }}
            >
              <Undo2 size={14} />
            </button>
          )}
        </span>
        <button
          onClick={() => pullFromTickTick()}
          title="Pull from TickTick"
          style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.9 }}
        >
          <RefreshCw size={12} />
          {syncStatus || (lastBackup ? formatTime(lastBackup) : '—')}
        </button>
      </div>
    </div>
  );
}
