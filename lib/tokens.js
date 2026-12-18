// Design tokens and colour utilities shared by every scene and by the site.

export const W = 1080;
export const H = 1920;

export const PALETTE = {
  paper: '#FAF7F2',
  paperDeep: '#F2ECE2',
  white: '#FFFFFF',
  ink: '#15161C',
  inkSoft: '#3A3C47',
  muted: '#7B7C88',
  hairline: '#E2DACD',
  indigo: '#4F46E5',
  teal: '#0D9488',
  coral: '#EA580C',
  blue: '#2563EB',
  violet: '#7C3AED',
  rose: '#E11D48',
  amber: '#D97706',
  emerald: '#059669',
  green: '#16A34A',
  greenInk: '#15803D',
  greenSoft: '#ECFDF3',
  red: '#DC2626',
  redInk: '#B91C1C',
  redSoft: '#FEF2F2',
  slate: '#64748B',
  sky: '#0284C7',
};

export const FONTS = {
  display: "'Bricolage Grotesque', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  body: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace",
};

export const BEAT_KEYS = ['hook', 'see', 'test', 'why', 'recap'];
export const BEAT_LABELS = {
  hook: 'THE QUESTION',
  see: 'PICTURE IT',
  test: 'THE TRAP',
  why: 'THE ANSWER',
  recap: 'REMEMBER THIS',
};

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

export function color(name) {
  if (!name) return PALETTE.ink;
  return PALETTE[name] || name;
}

function parseColor(candidate) {
  const value = color(candidate);
  if (typeof value === 'string') {
    const hex = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let digits = hex[1];
      if (digits.length === 3) digits = digits.split('').map((ch) => ch + ch).join('');
      return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
    }
    const rgb = value.match(/^rgba?\(([^)]+)\)/i);
    if (rgb) {
      const parts = rgb[1].split(',').map((part) => parseFloat(part));
      return [parts[0], parts[1], parts[2]];
    }
  }
  return [21, 22, 28];
}

/** Blend colour a toward colour b by t (0..1). */
export function mix(a, b, t) {
  const ca = parseColor(a);
  const cb = parseColor(b);
  const k = Math.max(0, Math.min(1, t));
  const channel = (i) => clampByte(ca[i] + (cb[i] - ca[i]) * k);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

/** Light tint of an accent, blended toward white. */
export function soft(c, amount = 0.86) {
  return mix(c, PALETTE.white, amount);
}

/** Positive amount lightens toward white, negative darkens toward ink. */
export function shade(c, amount) {
  return amount >= 0 ? mix(c, PALETTE.white, amount) : mix(c, PALETTE.ink, -amount);
}

export function withAlpha(c, alpha = 1) {
  const [r, g, b] = parseColor(c);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const TEX_MAP = {
  '\\lambda': 'λ', '\\mu': 'μ', '\\sigma': 'σ', '\\theta': 'θ', '\\alpha': 'α', '\\beta': 'β',
  '\\gamma': 'γ', '\\times': '×', '\\cdot': '·', '\\le': '≤', '\\leq': '≤', '\\ge': '≥', '\\geq': '≥',
  '\\neq': '≠', '\\approx': '≈', '\\to': '→', '\\rightarrow': '→', '\\nabla': '∇', '\\partial': '∂',
  '\\sum': 'Σ', '\\in': '∈', '\\infty': '∞',
};
const SUPERSCRIPTS = { '2': '²', '3': '³', 'T': 'ᵀ', '-1': '⁻¹', '-2': '⁻²' };

/** Convert the small amount of LaTeX in the quiz into clean Unicode for canvas text. */
export function texToUnicode(input) {
  if (input == null) return '';
  let out = String(input);
  out = out.replace(/\\text\{([^}]*)\}/g, '$1');
  out = out.replace(/\\mathcal\{L\}/g, 'ℒ').replace(/\\mathcal\{([A-Z])\}/g, '$1');
  out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  out = out.replace(/\\[a-zA-Z]+/g, (token) => TEX_MAP[token] || token.replace(/^\\/, ''));
  out = out.replace(/\^\{([^}]*)\}/g, (_, group) => SUPERSCRIPTS[group] || `^${group}`);
  out = out.replace(/\^([0-9T])/g, (_, group) => SUPERSCRIPTS[group] || `^${group}`);
  out = out.replace(/_\{([^}]*)\}/g, (_, group) => `_${group}`);
  out = out.replace(/\s+/g, ' ').replace(/\$/g, '').trim();
  return out;
}

// ── cv-tok dark/cinematic tokens ─────────────────────────────────────────────
/** Night palette: near-black stage, warm off-white ink. Use these for new scenes. */
export const DARK = {
  bg: '#05060A',
  bg2: '#0B0D14',
  panel: '#121521',
  ink: '#F4F1EA',
  inkSoft: '#C9C6D3',
  dim: '#8A8D9C',
  faint: '#4A4D5C',
  line: 'rgba(255,255,255,0.09)',
  good: '#3DFFA2',
  bad: '#FF4D6A',
  warn: '#FFC247',
};

/** Luminous accents that read on black. NEON[name] mirrors PALETTE accent names. */
export const NEON = {
  indigo: '#8B8CFF',
  teal: '#2EE6C8',
  coral: '#FF7A45',
  blue: '#4DA8FF',
  violet: '#B983FF',
  rose: '#FF4F8B',
  amber: '#FFC23D',
  emerald: '#3DF29A',
  sky: '#5CD6FF',
  lime: '#C6FF3D',
  pink: '#FF7AD9',
  white: '#FFFFFF',
};

/** Accent name → neon colour (falls back to the raw value). */
export function neon(name) {
  return NEON[name] || color(name);
}
