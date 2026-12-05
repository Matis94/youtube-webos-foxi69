/**
 * Subtitle look (Player): text colour, outline, outline colour and background,
 * over the style picked in YouTube's own subtitle settings.
 *
 * TEXT COLOUR
 *   Nuvio's subtitle palette (video.h video_legenda_texto_rgb) plus Grey and
 *   Dark Grey, or YouTube's Default.
 *
 * OUTLINE (from Nuvio, Nuvio_webOS_2.0.9.3, text.c)
 *   Outline is Stremio's soft ring (sombraSuave): 8 shadows at ±2.25 px at
 *   1080p, blurred 2.25 px; with Black it is #222222, as in Nuvio.
 *   Outline (Sharp) is Nuvio Smart TV's edge (bordaNitida / contornoNitido):
 *   the letter grown by a 2 px disk at 1080p, with no blur; each whole-pixel
 *   offset in the disk gets coverage r + 1 - distance, so the corners stay
 *   round. With Black it is pure #000000. On a 720p window both are 2/3 as
 *   thick.
 *
 * BACKGROUND
 *   None (no box behind the lines, nor behind the caption window), Black 50%,
 *   75% or 100%, or YouTube's Default.
 *
 * The player styles each caption line (span.ytp-caption-segment) inline, so
 * the rules use !important. Classes on <html>, read by rules in one <style>,
 * so a caption YouTube draws again keeps the look.
 */
import { configRead, configAddChangeListener } from './config.js';

export const TEXT_COLORS = {
  white: '#ffffff',
  lightGrey: '#d9d9d9',
  grey: '#b3b3b3',
  darkGrey: '#8c8c8c',
  yellow: '#ffde30',
  brightYellow: '#ffff00',
  orange: '#ffa500',
  red: '#ff5050',
  lightRed: '#ff6b6b',
  green: '#40e070',
  lightGreen: '#90ee90',
  brightGreen: '#00ff00',
  cyan: '#00ffff',
  blue: '#4e9cff',
  magenta: '#ff00ff',
  black: '#121212'
};

/** The outline is black. */
export const OUTLINE_COLORS = {
  black: '#000000'
};

export const BACKGROUNDS = {
  none: 'transparent',
  black50: 'rgba(0, 0, 0, 0.5)',
  black75: 'rgba(0, 0, 0, 0.75)',
  black100: '#000000'
};

const SEGMENT = '.ytp-caption-segment';
const WINDOW = '.ytp-caption-window-container .caption-window';
const STYLE_ID = 'ytaf-subtitle-look';
const SCALE_720 = 2 / 3;

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  return alpha >= 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${alpha})`;
}

function px(v) {
  return `${Math.round(v * 100) / 100}px`;
}

/** Outline (Sharp): copies at each whole-pixel offset of a disk, no blur. */
export function sharpShadow(color, scale = 1) {
  const r = 2 * scale;
  const reach = Math.ceil(r) + 1;
  const parts = [];
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (!dx && !dy) continue;
      const weight = Math.min(1, r + 1 - Math.sqrt(dx * dx + dy * dy));
      if (weight <= 0.1) continue;
      parts.push(`${dx}px ${dy}px 0 ${rgba(color, Math.round(weight * 100) / 100)}`);
    }
  }
  return parts.join(', ');
}

/** Outline: 8 shadows ±2.25 px at 1080p, blurred 2.25 px. */
export function softShadow(color, scale = 1) {
  const o = 2.25 * scale;
  const parts = [];
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      if (!dx && !dy) continue;
      parts.push(`${px(dx * o)} ${px(dy * o)} ${px(o)} ${rgba(color, 1)}`);
    }
  }
  return parts.join(', ');
}

/** Subtitle Opacity: Nuvio's levels, 95% to 5% in 5% steps (100% adds nothing). */
export const OPACITIES = {};
for (let pct = 95; pct >= 5; pct -= 5) OPACITIES[`p${pct}`] = pct / 100;

/** The outline's colour: Outline's Black is Stremio's #222222. */
export function outlineColor(style, colorKey) {
  const hex = OUTLINE_COLORS[colorKey] || OUTLINE_COLORS.black;
  return style === 'soft' && hex === '#000000' ? '#222222' : hex;
}

export function subtitleLookCss() {
  const lines = [];
  for (const [key, hex] of Object.entries(TEXT_COLORS)) {
    lines.push(`html.ytaf-subs-color-${key} ${SEGMENT} { color: ${hex} !important; }`);
  }
  for (const style of ['soft', 'sharp']) {
    const shadow = style === 'soft' ? softShadow : sharpShadow;
    for (const colorKey of Object.keys(OUTLINE_COLORS)) {
      const color = outlineColor(style, colorKey);
      const cls = `ytaf-subs-edge-${style}-${colorKey}`;
      lines.push(`html.${cls} ${SEGMENT} { text-shadow: ${shadow(color)} !important; }`);
      lines.push(`html.ytaf-vp-720.${cls} ${SEGMENT} { text-shadow: ${shadow(color, SCALE_720)} !important; }`);
    }
  }
  for (const [key, value] of Object.entries(BACKGROUNDS)) {
    lines.push(`html.ytaf-subs-bg-${key} ${SEGMENT} { background-color: ${value} !important; }`);
  }
  lines.push(`html.ytaf-subs-bg-none ${WINDOW} { background-color: transparent !important; }`);
  for (const [key, value] of Object.entries(OPACITIES)) {
    lines.push(`html.ytaf-subs-opacity-${key} ${SEGMENT} { opacity: ${value} !important; }`);
  }
  return lines.join('\n');
}

/** The <html> classes for the settings and the window's height. */
export function subtitleLookClasses(settings, height) {
  const s = settings || {};
  const out = [];
  if (TEXT_COLORS[s.textColor]) out.push(`ytaf-subs-color-${s.textColor}`);
  if (s.outline === 'soft' || s.outline === 'sharp') {
    const colorKey = OUTLINE_COLORS[s.outlineColor] ? s.outlineColor : 'black';
    out.push(`ytaf-subs-edge-${s.outline}-${colorKey}`);
  }
  if (BACKGROUNDS[s.background]) out.push(`ytaf-subs-bg-${s.background}`);
  if (OPACITIES[s.opacity]) out.push(`ytaf-subs-opacity-${s.opacity}`);
  if (Number(height) > 0 && Number(height) <= 800) out.push('ytaf-vp-720');
  return out;
}

/** Every class subtitleLookClasses can give. */
export function allSubtitleLookClasses() {
  const out = ['ytaf-vp-720'];
  for (const key of Object.keys(TEXT_COLORS)) out.push(`ytaf-subs-color-${key}`);
  for (const style of ['soft', 'sharp']) {
    for (const colorKey of Object.keys(OUTLINE_COLORS)) out.push(`ytaf-subs-edge-${style}-${colorKey}`);
  }
  for (const key of Object.keys(BACKGROUNDS)) out.push(`ytaf-subs-bg-${key}`);
  for (const key of Object.keys(OPACITIES)) out.push(`ytaf-subs-opacity-${key}`);
  return out;
}

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = subtitleLookCss();
  (document.head || document.documentElement).appendChild(style);
}

function applySubtitleLook() {
  const root = document.documentElement;
  if (!root || !root.classList) return;
  const wanted = subtitleLookClasses({
    textColor: configRead('subtitleTextColor'),
    outline: configRead('subtitleOutline'),
    outlineColor: configRead('subtitleOutlineColor'),
    background: configRead('subtitleBackground'),
    opacity: configRead('subtitleOpacity')
  }, window.innerHeight);
  // The window's own class only: nothing to style while all are YouTube's.
  if (wanted.length > (wanted.indexOf('ytaf-vp-720') === -1 ? 0 : 1)) injectStyle();
  for (const cls of allSubtitleLookClasses()) {
    if (wanted.indexOf(cls) === -1) root.classList.remove(cls);
  }
  for (const cls of wanted) root.classList.add(cls);
}

if (typeof window !== 'undefined') {
  applySubtitleLook();
  for (const key of ['subtitleTextColor', 'subtitleOutline', 'subtitleOutlineColor', 'subtitleBackground', 'subtitleOpacity']) {
    configAddChangeListener(key, applySubtitleLook);
  }
}
