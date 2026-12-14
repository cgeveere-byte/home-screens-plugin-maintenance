import React, { useEffect, useMemo, useState } from 'react';
import { hostFrameStyle } from './host-style';

const VERSION = '1.0.0';
const CACHE_KEY = 'hs-maintenance-v1';

type Status = 'fresh' | 'aging' | 'stale';

interface Item {
  description: string;
  lastCompleted: Date | null;
  group: string;
  targetMs: number | null;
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

    items.push({ description, lastCompleted, group: currentGroup, targetMs });
  }

  return items;
}

function statusFor(item: Item, agingPercent: number, stalePercent: number, now: Date): Status {
  if (!item.lastCompleted || !item.targetMs || item.targetMs <= 0) return 'fresh';
  const elapsed = now.getTime() - item.lastCompleted.getTime();
  const agingAt = item.targetMs * (agingPercent / 100);
  const staleAt = item.targetMs * (stalePercent / 100);
  if (elapsed >= staleAt) return 'stale';
  if (elapsed >= agingAt) return 'aging';
  return 'fresh';
}

function formatDate(d: Date | null): string {
  if (!d) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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
    // rough fallback: assume dark mode if color looks light or empty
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
    // dark mode
    if (status === 'aging') return { background: '#92400e', color: '#fef3c7' };
    return { background: '#7f1d1d', color: '#fecaca' };
  }
  // light mode
  if (status === 'aging') return { background: '#fef08a', color: '#713f12' };
  return { background: '#fecaca', color: '#7f1d1d' };
}

function readCache(): Item[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map((i: any) => ({
      ...i,
      lastCompleted: i.lastCompleted ? new Date(i.lastCompleted) : null,
    }));
  } catch {
    return null;
  }
}

function writeCache(items: Item[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch {}
}

export default function MaintenanceList({ config = {}, style = {} }: { config?: any; style?: any }) {
  const {
    title = 'Maintenance',
    items: itemsRaw = '',
    targetDuration = 30,
    targetUnit = 'days',
    agingPercent = 75,
    stalePercent = 100,
  } = config;

  const [now, setNow] = useState(() => new Date());
  const [cached] = useState(() => readCache());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const items = useMemo(() => {
    const parsed = parseItems(itemsRaw, Number(targetDuration) || 0, String(targetUnit));
    // sort oldest to most recent (ascending lastCompleted; nulls last)
    parsed.sort((a, b) => {
      if (!a.lastCompleted && !b.lastCompleted) return 0;
      if (!a.lastCompleted) return 1;
      if (!b.lastCompleted) return -1;
      return a.lastCompleted.getTime() - b.lastCompleted.getTime();
    });
    writeCache(parsed);
    return parsed;
  }, [itemsRaw, targetDuration, targetUnit]);

  const displayItems = items.length ? items : (cached || []);

  const lightText = isLightText(style.textColor || '');

  const frame = hostFrameStyle(style);

  return (
    <div style={{ ...frame, display: 'flex', flexDirection: 'column', fontFamily: frame.fontFamily || 'Jost, system-ui, sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.6em', flexShrink: 0 }}>
        <div style={{ fontSize: '1.35em', fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', containerType: 'inline-size' }}>
        {displayItems.length === 0 ? (
          <div style={{ opacity: 0.6, fontSize: '0.95em' }}>No items configured.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35em' }}>
            {displayItems.map((item, idx) => {
              const status = statusFor(item, Number(agingPercent) || 75, Number(stalePercent) || 100, now);
              const colors = rowColors(status, lightText);
              const prevGroup = idx > 0 ? displayItems[idx - 1].group : null;
              const showGroup = item.group && item.group !== prevGroup;
              return (
                <React.Fragment key={idx}>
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
                      gap: '0.8em',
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
                    <div style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', opacity: status === 'fresh' ? 0.75 : 1 }}>
                      {formatDate(item.lastCompleted)}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5em', fontSize: '0.65em', opacity: 0.55, flexShrink: 0, letterSpacing: '0.02em' }}>
        <span>v{VERSION}</span>
        <span>{formatTime(now)}</span>
      </div>
    </div>
  );
}
