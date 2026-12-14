// The host's module frame, implemented plugin-side.
// Copied from other plugins for consistency.

import type { CSSProperties } from 'react';

export interface HostModuleStyle {
  fontSize: number;
  fontFamily: string;
  textColor: string;
  backgroundColor: string;
  borderRadius: number;
  padding: number;
  opacity: number;
  backdropBlur: number;
  borderWidth?: number;
  borderColor?: string;
  shadowSize?: number;
}

const DEFAULT_BORDER_COLOR = 'rgba(255, 255, 255, 0.15)';

function finite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function parseColor(input: string): [number, number, number] | null {
  if (typeof input !== 'string') return null;
  const value = input.trim();

  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])[0-9a-f]?$/i.exec(value);
  if (short) {
    return [
      parseInt(short[1] + short[1], 16),
      parseInt(short[2] + short[2], 16),
      parseInt(short[3] + short[3], 16),
    ];
  }

  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/i.exec(value);
  if (hex) {
    return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16)];
  }

  const fn = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(value);
  if (fn) {
    const rgb: [number, number, number] = [
      Math.round(Number(fn[1])), Math.round(Number(fn[2])), Math.round(Number(fn[3])),
    ];
    if (rgb.every((c) => Number.isFinite(c) && c >= 0 && c <= 255)) return rgb;
  }

  return null;
}

export function alphaOf(input: string): number {
  if (typeof input !== 'string') return 1;
  const value = input.trim();

  const shortHex = /^#[0-9a-f]{3}([0-9a-f])$/i.exec(value);
  if (shortHex) return parseInt(shortHex[1] + shortHex[1], 16) / 255;

  const hex = /^#[0-9a-f]{6}([0-9a-f]{2})$/i.exec(value);
  if (hex) return parseInt(hex[1], 16) / 255;

  const fn = /^rgba?\(\s*[\d.%]+[\s,]+[\d.%]+[\s,]+[\d.%]+[\s,/]+([\d.]+)(%?)\s*\)$/i
    .exec(value);
  if (fn) {
    const n = Number(fn[1]);
    if (!Number.isFinite(n)) return 1;
    return Math.min(1, Math.max(0, fn[2] ? n / 100 : n));
  }

  return 1;
}

const resolved = new Map<string, string | null>();
let colorProbe: CanvasRenderingContext2D | null | undefined;

function probeContext(): CanvasRenderingContext2D | null {
  if (colorProbe !== undefined) return colorProbe;
  colorProbe = null;
  if (typeof document !== 'undefined') {
    try {
      colorProbe = document.createElement('canvas').getContext('2d');
    } catch {
      colorProbe = null;
    }
  }
  return colorProbe;
}

export function resolveColor(input: string): string | null {
  if (typeof input !== 'string' || input === '') return null;

  const cached = resolved.get(input);
  if (cached !== undefined) return cached;

  let out: string | null = null;
  const ctx = probeContext();
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillStyle = input;
    const first = ctx.fillStyle;
    ctx.fillStyle = '#ffffff';
    ctx.fillStyle = input;
    const second = ctx.fillStyle;
    if (typeof first === 'string' && first === second && parseColor(first)) out = first;
  } else if (parseColor(input)) {
    out = input.trim();
  }

  resolved.set(input, out);
  return out;
}

export function colorWithAlpha(color: string, alpha: number): string | null {
  if (!Number.isFinite(alpha)) return null;
  if (alpha >= 1) return color;
  const resolvedColor = resolveColor(color);
  const rgb = resolvedColor ? parseColor(resolvedColor) : null;
  if (!resolvedColor || !rgb) return null;
  const base = alphaOf(resolvedColor);
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${base * Math.max(0, alpha)})`;
}

export function moduleShadow(size: number): string | undefined {
  if (!Number.isFinite(size) || size <= 0) return undefined;
  const offset = Math.round(size / 2);
  const ambient = Math.round(size / 2);
  return 'inset 0 1px 0 rgba(255, 255, 255, 0.12), '
    + `0 ${offset}px ${size}px rgba(0, 0, 0, 0.8), `
    + `0 0 ${ambient}px rgba(255, 255, 255, 0.04)`;
}

const FONT_STACKS = new Map<string, string>([
  ['inter', 'var(--font-inter), system-ui, sans-serif'],
  ['roboto', 'var(--font-roboto), system-ui, sans-serif'],
  ['poppins', 'var(--font-poppins), system-ui, sans-serif'],
  ['system-ui', 'system-ui, -apple-system, "Segoe UI", sans-serif'],
  ['playfair', 'var(--font-playfair), Georgia, serif'],
  ['lora', 'var(--font-lora), Georgia, serif'],
  ['dm-serif', 'var(--font-dm-serif), Georgia, serif'],
  ['georgia', 'Georgia, "Times New Roman", serif'],
  ['jetbrains', 'var(--font-jetbrains), ui-monospace, monospace'],
  ['mono', 'ui-monospace, "SF Mono", Menlo, monospace'],
  ['bebas', 'var(--font-bebas), Impact, sans-serif'],
  ['caveat', 'var(--font-caveat), cursive'],
  ['pacifico', 'var(--font-pacifico), cursive'],
  ['jost', 'var(--font-jost), system-ui, sans-serif'],
]);

const LEGACY_FONT_IDS = new Map<string, string>([
  ['Inter, system-ui, sans-serif', 'inter'],
  ['Georgia, serif', 'georgia'],
  ['monospace', 'mono'],
  ['system-ui, sans-serif', 'system-ui'],
]);

export function resolveFontStack(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const direct = FONT_STACKS.get(trimmed);
  if (direct) return direct;

  const legacy = LEGACY_FONT_IDS.get(trimmed);
  if (legacy) return FONT_STACKS.get(legacy) ?? trimmed;

  return trimmed;
}

export const DEFAULT_BASE_FONT_SIZE = 16;

export interface HostFrameOptions {
  chromeless?: boolean;
  baseFontSize?: number;
}

export function scalePx(n: number): string {
  return `calc(${n}px * var(--u, 1))`;
}

export function hostFrameStyle(
  style: HostModuleStyle,
  options: HostFrameOptions = {},
): CSSProperties {
  const chromeless = options.chromeless ?? false;
  const base = finite(options.baseFontSize, DEFAULT_BASE_FONT_SIZE) || DEFAULT_BASE_FONT_SIZE;
  const fontSize = Number.isFinite(style.fontSize) && style.fontSize > 0
    ? style.fontSize
    : base;
  const opacity = Math.min(1, Math.max(0, finite(style.opacity, 1)));
  const blur = chromeless ? 0 : Math.max(0, finite(style.backdropBlur, 0));
  const hasBlur = blur > 0;
  const borderWidth = chromeless ? 0 : Math.max(0, finite(style.borderWidth, 0));
  const shadowSize = chromeless ? 0 : Math.max(0, finite(style.shadowSize, 0));
  const bakedBackground = hasBlur
    ? colorWithAlpha(style.backgroundColor, opacity)
    : null;

  return {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    boxSizing: 'border-box',
    ['--u' as string]: fontSize / base,
    fontFamily: resolveFontStack(style.fontFamily),
    fontSize,
    color: style.textColor,
    backgroundColor: chromeless
      ? 'transparent'
      : bakedBackground ?? style.backgroundColor,
    opacity: bakedBackground ? undefined : opacity,
    borderRadius: finite(style.borderRadius, 0),
    padding: finite(style.padding, 0),
    border: borderWidth > 0
      ? `${borderWidth}px solid ${style.borderColor ?? DEFAULT_BORDER_COLOR}`
      : undefined,
    boxShadow: moduleShadow(shadowSize),
    backdropFilter: hasBlur ? `blur(${blur}px)` : undefined,
    WebkitBackdropFilter: hasBlur ? `blur(${blur}px)` : undefined,
  };
}
