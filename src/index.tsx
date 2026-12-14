import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Undo2 } from 'lucide-react';
import { hostFrameStyle } from './host-style';

const VERSION = '1.0.4';
const CACHE_KEY = 'hs-maintenance-v1';
const OVERRIDES_KEY = 'hs-maintenance-overrides-v1';
const LAST_UPDATED_KEY = 'hs-maintenance-lastupdated-v1';

type Status = 'fresh' | 'aging' | 'stale';

interface Item {
  key: string;
  description: string;
  lastCompleted: Date | null;
  group: string;
  targetMs: number | null;
}

function itemKey(group: string, description: string) {
  return `${group}\0${description}`;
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

    items.push({
      key: itemKey(currentGroup, description),
      description,
      lastCompleted,
      group: currentGroup,
      targetMs,
    });
  }

  return items;
}

function thresholdMs(
  mode: string,
  percent: number,
  absolute: number,
  absUnit: string,
  targetMs: number | null,
): number {
  if (mode === 'absolute' && absolute > 0) {
    return absUnit === 'hours' ? absolute * 3600000 : absolute * 86400000;
  }
  if (!targetMs || targetMs <= 0) return Infinity;
  return targetMs * (Math.max(0, percent) / 100);
}

function statusFor(
  item: Item,
  agingMode: string,
  agingPercent: number,
  agingAbsolute: number,
  agingAbsoluteUnit: string,
  staleMode: string,
  stalePercent: number,
  staleAbsolute: number,
  staleAbsoluteUnit: string,
  now: Date,
): Status {
  if (!item.lastCompleted) return 'fresh';
  const elapsed = now.getTime() - item.lastCompleted.getTime();
  const agingAt = thresholdMs(agingMode, agingPercent, agingAbsolute, agingAbsoluteUnit, item.targetMs);
  const staleAt = thresholdMs(staleMode, stalePercent, staleAbsolute, staleAbsoluteUnit, item.targetMs);
  if (elapsed >= staleAt) return 'stale';
  if (elapsed >= agingAt) return 'aging';
  return 'fresh';
}

function formatDate(d: Date | null): string {
  if (!d) return '\u2014';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSince(d: Date | null, now: Date): string {
  if (!d) return '\u2014';
  const diff = now.getTime() - d.getTime();
  if (diff < 0) return 'future';
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return 'now';
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(diff / 86400000);
  return `${days}d`;
}

function formatTime(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function isLightText(color: string): boolean {
  const raw = String(color || '').trim();
  const hex = raw.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return !raw || raw.toLowerCase().includes('fff') || raw.toLowerCase().includes('white');
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 160;
}

function rowColors(status: Status, lightText: boolean) {
  if (status === 'fresh') return {};
  if (lightText) {
    if (status === 'aging') return { background: '#92400e', color: '#fef3c7' };
    return { background: '#7f1d1d', color: '#fecaca' };
  }
  if (status === 'aging') return { background: '#fef08a', color: '#713f12' };
  return { background: '#fecaca', color: '#7f1d1d' };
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

function readLastUpdated(): Date | null {
  try {
    const raw = localStorage.getItem(LAST_UPDATED_KEY);
    return raw ? new Date(raw) : null;
  } catch {
    return null;
  }
}

function writeLastUpdated(d: Date) {
  try {
    localStorage.setItem(LAST_UPDATED_KEY, d.toISOString());
  } catch {}
}

export default function MaintenanceList({ config = {}, style = {} }: { config?: any; style?: any }) {
  const {
    title = 'Maintenance',
    items: itemsRaw = '',
    targetDuration = 30,
    targetUnit = 'days',
    agingMode = 'percent',
    agingPercent = 75,
    agingAbsolute = 20,
    agingAbsoluteUnit = 'days',
    staleMode = 'percent',
    stalePercent = 100,
    staleAbsolute = 30,
    staleAbsoluteUnit = 'days',
    showDaysSince = false,
  } = config;

  const [now, setNow] = useState(() => new Date());
  const [overrides, setOverrides] = useState<Record<string, string>>(() => readOverrides());
  const [lastUpdated, setLastUpdated] = useState<Date>(() => readLastUpdated() || new Date());
  const [undo, setUndo] = useState<{ key: string; prev: string | null; at: number; label: string } | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDays, setEditDays] = useState(0);
  const [editHours, setEditHours] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  // Auto-clear undo after 5 minutes
  useEffect(() => {
    if (!undo) return;
    const remaining = 5 * 60 * 1000 - (Date.now() - undo.at);
    if (remaining <= 0) {
      setUndo(null);
      return;
    }
    const t = setTimeout(() => setUndo(null), remaining);
    return () => clearTimeout(t);
  }, [undo]);

  const items = useMemo(() => {
    const base = parseItems(itemsRaw, Number(targetDuration) || 0, String(targetUnit));
    const withOverrides = base.map((item) => {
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
      return a.lastCompleted.getTime() - b.lastCompleted.getTime();
    });
    return withOverrides;
  }, [itemsRaw, targetDuration, targetUnit, overrides]);

  const applyOverride = (key: string, date: Date | null, label: string) => {
    const prev = overrides[key] || null;
    const next = { ...overrides };
    if (date) next[key] = date.toISOString();
    else delete next[key];
    setOverrides(next);
    writeOverrides(next);
    const updated = new Date();
    setLastUpdated(updated);
    writeLastUpdated(updated);
    setUndo({ key, prev, at: Date.now(), label });
  };

  const markToday = (item: Item) => {
    applyOverride(item.key, new Date(), item.description);
  };

  const applyEdit = (item: Item) => {
    const offsetMs = (Number(editDays) || 0) * 86400000 + (Number(editHours) || 0) * 3600000;
    const d = new Date(Date.now() - offsetMs);
    applyOverride(item.key, d, item.description);
    setEditingKey(null);
  };

  const doUndo = () => {
    if (!undo) return;
    const next = { ...overrides };
    if (undo.prev) next[undo.key] = undo.prev;
    else delete next[undo.key];
    setOverrides(next);
    writeOverrides(next);
    const updated = new Date();
    setLastUpdated(updated);
    writeLastUpdated(updated);
    setUndo(null);
  };

  const lightText = isLightText(style.textColor || '');
  const frame = hostFrameStyle(style);

  return (
    <div style={{ ...frame, display: 'flex', flexDirection: 'column', fontFamily: frame.fontFamily || 'Jost, system-ui, sans-serif', position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.6em', flexShrink: 0 }}>
        <div style={{ fontSize: '1.35em', fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
      </div>

      {undo && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5em', padding: '0.35em 0.6em', marginBottom: '0.5em', background: 'rgba(59, 130, 246, 0.18)', borderRadius: '0.35em', fontSize: '0.8em' }}>
          <span>Updated {undo.label}</span>
          <button
            onClick={doUndo}
            style={{ display: 'flex', alignItems: 'center', gap: '0.25em', background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '0.9em', padding: '0.15em 0.4em' }}
          >
            <Undo2 size={14} /> Undo
          </button>
        </div>
      )}

      <div style={{ flex: 1, overflow: 'auto', containerType: 'inline-size' }}>
        {items.length === 0 ? (
          <div style={{ opacity: 0.6, fontSize: '0.95em' }}>No items configured.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35em' }}>
            {items.map((item, idx) => {
              const status = statusFor(
                item,
                agingMode, Number(agingPercent) || 75, Number(agingAbsolute) || 0, agingAbsoluteUnit,
                staleMode, Number(stalePercent) || 100, Number(staleAbsolute) || 0, staleAbsoluteUnit,
                now,
              );
              const colors = rowColors(status, lightText);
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
                      ...colors,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.description}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4em', flexShrink: 0 }}>
                      <span style={{ fontVariantNumeric: 'tabular-nums', opacity: status === 'fresh' ? 0.75 : 1 }}>
                        {showDaysSince ? formatSince(item.lastCompleted, now) : formatDate(item.lastCompleted)}
                      </span>
                      <button
                        onClick={() => markToday(item)}
                        title="Mark done today"
                        style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: '0.1em', display: 'flex', opacity: 0.7 }}
                      >
                        <Check size={16} strokeWidth={2.5} />
                      </button>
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

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4, fontSize: '10px', lineHeight: 1.2, opacity: 0.4, flexShrink: 0, pointerEvents: 'none', userSelect: 'none' }}>
        <span>v{VERSION}</span>
        <span>updated {formatTime(lastUpdated)}</span>
      </div>
    </div>
  );
}
