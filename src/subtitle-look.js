/**
 * Subtitle look (Player): text colour, outline, outline colour, background and
 * opacity, over the style picked in YouTube's own subtitle settings.
 *
 * TEXT COLOUR
 *   White, Light Grey, Grey, Dark Grey, Yellow, Orange, Red or Light Red,
 *   or YouTube's Default.
 *
 * OUTLINE
 *   Outline (soft) is a soft ring: 8 shadows at ±2.25 px at 1080p, blurred
 *   2.25 px; with Black it is #222222.
 *   Outline (sharp) is a crisp edge: the letter grown by a 2 px disk at
 *   1080p, with no blur; each whole-pixel offset in the disk gets coverage
 *   r + 1 - distance, so the corners stay round. With Black it is pure
 *   #000000. On a 720p window the soft and sharp outlines are 2/3 as thick.
 *   Outline (bold) uses 8 black shadows at 92% opacity with no blur. Their
 *   offset is one sixteenth of the text size, with a 2 px minimum.
 *
 * BACKGROUND
 *   None (no box behind the lines, nor behind the caption window), Black 50%,
 *   75% or 100%, or YouTube's Default.
 *
 * OPACITY
 *   100% down to 5% in 5% steps: the whole line (text, outline and its
 *   background) dimmed.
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
  orange: '#ffa500',
  red: '#ff5050',
  lightRed: '#ff6b6b'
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
const CAPTION_AREA = '.ytp-caption-window-container';
const WINDOW = `${CAPTION_AREA} .caption-window`;
const STYLE_ID = 'ytaf-subtitle-look';
const SCALE_720 = 2 / 3;
const OUTLINE_STYLES = ['soft', 'sharp', 'bold'];
const BOLD_MIN_CLASS = 'ytaf-subs-bold-min';
const BOLD_MIN = 2;
const BOLD_DIVISOR = 16;
const BOLD_EM = `${1 / BOLD_DIVISOR}em`;
const BOLD_OFFSET = `max(${BOLD_MIN}px, ${BOLD_EM})`;
const BOLD_NEGATIVE_OFFSET = `calc(-1 * ${BOLD_OFFSET})`;
const supportsBoldOffset = typeof window !== 'undefined' && window.CSS &&
  typeof window.CSS.supports === 'function' &&
  window.CSS.supports('text-shadow', `${BOLD_OFFSET} ${BOLD_NEGATIVE_OFFSET} 0 #000`);

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  return alpha >= 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${alpha})`;
}

function px(v) {
  return `${Math.round(v * 100) / 100}px`;
}

/** Outline (sharp): copies at each whole-pixel offset of a disk, no blur. */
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

/** Outline (soft): 8 shadows ±2.25 px at 1080p, blurred 2.25 px. */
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

function boldShadow(color, offset, negative = `-${offset}`) {
  const ink = rgba(color, 0.92);
  const offsets = [negative, '0', offset];
  const parts = [];
  for (const y of offsets) {
    for (const x of offsets) {
      if (x === '0' && y === '0') continue;
      parts.push(`${x} ${y} 0 ${ink}`);
    }
  }
  return parts.join(', ');
}

/** Subtitle Opacity: 95% to 5% in 5% steps (100% adds nothing). */
export const OPACITIES = {};
for (let pct = 95; pct >= 5; pct -= 5) OPACITIES[`p${pct}`] = pct / 100;

/** The outline's colour: Outline (soft) uses #222222 for Black. */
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
  for (const [colorKey, color] of Object.entries(OUTLINE_COLORS)) {
    const bold = `html.ytaf-subs-edge-bold-${colorKey} ${SEGMENT}`;
    if (supportsBoldOffset) {
      lines.push(`${bold} { text-shadow: ${boldShadow(color, BOLD_OFFSET, BOLD_NEGATIVE_OFFSET)} !important; }`);
    } else {
      lines.push(`${bold} { text-shadow: ${boldShadow(color, BOLD_EM)} !important; }`);
      lines.push(`${bold}.${BOLD_MIN_CLASS} { text-shadow: ${boldShadow(color, `${BOLD_MIN}px`)} !important; }`);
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
  if (OUTLINE_STYLES.includes(s.outline)) {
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
  for (const style of OUTLINE_STYLES) {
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

// Older browsers support em in text-shadow but lack max(). Mark segments
// below the minimum when the player creates them or updates their font size.
let boldObserver;

function collectBoldSegments(node, segments) {
  if (node.nodeType !== 1) return;
  if (node.matches(SEGMENT)) segments.add(node);
  for (const segment of node.querySelectorAll(SEGMENT)) segments.add(segment);
}

function updateBoldMinimum(segments) {
  const measurements = [];
  for (const segment of segments) {
    if (!document.documentElement.contains(segment)) continue;
    const size = parseFloat(window.getComputedStyle(segment).fontSize);
    measurements.push([segment, size < BOLD_MIN * BOLD_DIVISOR]);
  }
  for (const [segment, belowMinimum] of measurements) {
    segment.classList.toggle(BOLD_MIN_CLASS, belowMinimum);
  }
}

function refreshBoldMinimum() {
  updateBoldMinimum(document.querySelectorAll(SEGMENT));
}

function watchBoldMinimum(active) {
  if (supportsBoldOffset || typeof MutationObserver !== 'function') return;
  if (!active && boldObserver) {
    boldObserver.disconnect();
    boldObserver = undefined;
    window.removeEventListener('resize', refreshBoldMinimum);
    for (const segment of document.querySelectorAll(`${SEGMENT}.${BOLD_MIN_CLASS}`)) {
      segment.classList.remove(BOLD_MIN_CLASS);
    }
  }
  if (!active || boldObserver) return;

  boldObserver = new MutationObserver((records) => {
    const segments = new Set();
    for (const record of records) {
      if (record.type === 'attributes') {
        const node = record.target;
        if (node.matches(SEGMENT) || node.closest(CAPTION_AREA)) collectBoldSegments(node, segments);
      } else {
        for (const node of record.addedNodes) collectBoldSegments(node, segments);
      }
    }
    updateBoldMinimum(segments);
  });
  boldObserver.observe(document.documentElement, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['style']
  });
  window.addEventListener('resize', refreshBoldMinimum);
  refreshBoldMinimum();
}

function applySubtitleLook() {
  const root = document.documentElement;
  if (!root || !root.classList) return;
  const outline = configRead('subtitleOutline');
  const wanted = subtitleLookClasses({
    textColor: configRead('subtitleTextColor'),
    outline,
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
  watchBoldMinimum(outline === 'bold');
}

if (typeof window !== 'undefined') {
  applySubtitleLook();
  for (const key of ['subtitleTextColor', 'subtitleOutline', 'subtitleOutlineColor', 'subtitleBackground', 'subtitleOpacity']) {
    configAddChangeListener(key, applySubtitleLook);
  }
}
