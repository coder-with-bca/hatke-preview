// ============================================================================
// HATKE E-BOOKS — COMPREHENSIVE UI PREFERENCES, EFFECTS & AUDIO ENGINE
// Persists all appearance, typography, layout, motion, audio & touch settings.
// Strictly uses Hatke palette (no blue, teal, cyan or cobalt).
// ============================================================================

const PREFS_KEY = 'hatke-prefs-v2';

export const DEFAULT_PREFS = {
  uiTheme: 'default',       // default | neon | site | matte | neu | clay | aurora | brutal | bento | outline | contrast | minimal | sky
  parallax: 'off',          // on | off
  hoverFx: 'on',            // on | off
  bgTone: 'paper',          // default | ice | paper | lavender | rose | sage | sky | slate
  accent: 'red',            // teal | blue | violet | pink | orange | green | red | indigo | cyan | lime | rose | gold
  font: 'default',          // default | serif | rounded | mono | poppins | nunito | quicksand | merri | playfair | caveat
  fontScale: 100,           // 85..115
  lineSpacing: 'default',   // default | relaxed | tight | cosy | loose | airy | xairy
  cornerStyle: 'soft',      // soft | round | sharp | tight | squircle | pill | leaf
  btnShape: 'default',      // default | pill | square | round | leaf | tab | blob
  cardStyle: 'default',     // default | flat | outlined | soft | sharp | glow | double
  pattern: 'grid',          // default | dots | grid | lines | cross | waves | hex | stars | noise | circles | zigzag
  density: 'default',       // default | compact | roomy | tight | cosy | airy
  cardSize: 'default',      // default | compact | large
  navStyle: 'classic',      // classic | glow | raised | notch | pill | compact | icons | segment | square | dock
  cartBg: 'default',        // default | page | clean | tint | glass
  anim: 'default',          // default | off | slow | snappy | bouncy | pop
  glass: 'default',         // default | flat | frost | soft | tint | clear
  snow: 'off',              // on | off
  bookCursor: 'off',        // on | off
  sound: 'off',             // on | off
  soundStyle: 'chime',      // chime | pop | click | drop | bell | bubble | wood | star | calm | toy
  soundVol: 45,             // 0..100
  tapSize: 'default'        // default | small | medium | large | xlarge | huge
};

export const FONT_MAP = {
  default: "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
  serif: 'Georgia, "Times New Roman", serif',
  rounded: '"Nunito", "Quicksand", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  poppins: '"Poppins", sans-serif',
  nunito: '"Nunito", sans-serif',
  quicksand: '"Quicksand", sans-serif',
  merri: '"Merriweather", Georgia, serif',
  playfair: '"Playfair Display", Georgia, serif',
  caveat: '"Caveat", "Segoe Script", cursive'
};

// All 12 accent presets mapped strictly to Hatke-safe warm/ink/berry/olive tones (zero blue/teal/cyan/cobalt)
export const ACCENT_PRESETS = {
  teal:   { label: 'Teal (Sage Olive)', hex: '#3F6212', hover: '#365314', ink: '#FFFFFF', soft: 'rgba(63, 98, 18, 0.13)' },
  blue:   { label: 'Blue (Burnt Sienna)', hex: '#C82E13', hover: '#A5240E', ink: '#FFFFFF', soft: 'rgba(200, 46, 19, 0.13)' },
  violet: { label: 'Violet (Plum)', hex: '#7C2D68', hover: '#612151', ink: '#FFFFFF', soft: 'rgba(124, 45, 104, 0.13)' },
  pink:   { label: 'Pink (Berry)', hex: '#BE185D', hover: '#9D174D', ink: '#FFFFFF', soft: 'rgba(190, 24, 93, 0.13)' },
  orange: { label: 'Orange (Tangerine)', hex: '#EA580C', hover: '#C2410C', ink: '#FFFFFF', soft: 'rgba(234, 88, 12, 0.14)' },
  green:  { label: 'Green (Forest)', hex: '#166534', hover: '#14532D', ink: '#FFFFFF', soft: 'rgba(22, 101, 52, 0.13)' },
  red:    { label: 'Red (Vermilion)', hex: '#E23B1D', hover: '#C82E13', ink: '#FFFFFF', soft: 'rgba(226, 59, 29, 0.12)' },
  indigo: { label: 'Indigo (Espresso)', hex: '#3D2B24', hover: '#261A15', ink: '#FAF6EE', soft: 'rgba(61, 43, 36, 0.14)' },
  cyan:   { label: 'Cyan (Amber)', hex: '#B45309', hover: '#92400E', ink: '#FFFFFF', soft: 'rgba(180, 83, 9, 0.14)' },
  lime:   { label: 'Lime (Moss)', hex: '#4D7C0F', hover: '#3F6212', ink: '#FFFFFF', soft: 'rgba(77, 124, 15, 0.14)' },
  rose:   { label: 'Rose (Crimson)', hex: '#B91C1C', hover: '#991B1B', ink: '#FFFFFF', soft: 'rgba(185, 28, 28, 0.13)' },
  gold:   { label: 'Gold (Marigold)', hex: '#FFD13B', hover: '#F0BE1F', ink: '#181412', soft: 'rgba(255, 209, 59, 0.28)' }
};

export const BG_PRESETS = {
  default:  { label: 'Clean white', lightBg: '#FFFFFF', lightElev: '#FAF8F4', darkBg: '#12100E', darkElev: '#1C1815' },
  ice:      { label: 'Ice mint',    lightBg: '#FBF9F4', lightElev: '#FFFFFF', darkBg: '#151310', darkElev: '#201C17' },
  paper:    { label: 'Warm paper',  lightBg: '#FAF6EE', lightElev: '#FFFDF9', darkBg: '#12100E', darkElev: '#1C1815' },
  lavender: { label: 'Soft lavender', lightBg: '#F8EFF4', lightElev: '#FFF9FC', darkBg: '#181217', darkElev: '#231A22' },
  rose:     { label: 'Rose mist',   lightBg: '#FBF0EC', lightElev: '#FFF9F7', darkBg: '#191211', darkElev: '#241A18' },
  sage:     { label: 'Calm sage',   lightBg: '#F2F3E8', lightElev: '#FAFBF4', darkBg: '#141511', darkElev: '#1E2019' },
  sky:      { label: 'Daylight sky', lightBg: '#FFF7E2', lightElev: '#FFFDF6', darkBg: '#17140E', darkElev: '#221D14' },
  slate:    { label: 'Cool slate',  lightBg: '#EDE7DE', lightElev: '#F9F6F0', darkBg: '#141210', darkElev: '#1F1C18' }
};

export function readPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return { ...DEFAULT_PREFS, ...(raw && typeof raw === 'object' ? raw : {}) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

let current = readPrefs();

export function getPrefs() {
  return current;
}

export function resetAllPrefs() {
  current = { ...DEFAULT_PREFS };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(current));
  } catch {
    // Ignore
  }
  applyPrefs(current);
  return current;
}

export function setPref(key, value) {
  return applyPrefs({ [key]: value });
}

export function applyPrefs(patch = {}) {
  current = { ...current, ...patch };
  const root = document.documentElement;
  const ds = root.dataset;

  ds.uiTheme = current.uiTheme;
  ds.parallax = current.parallax;
  ds.hoverFx = current.hoverFx;
  ds.bgTone = current.bgTone;
  ds.accent = current.accent;
  ds.font = current.font;
  ds.line = current.lineSpacing;
  ds.corner = current.cornerStyle;
  ds.btnShape = current.btnShape;
  ds.cardStyle = current.cardStyle;
  ds.pattern = current.pattern;
  ds.density = current.density;
  ds.cardSize = current.cardSize;
  ds.navStyle = current.navStyle;
  ds.cartBg = current.cartBg;
  ds.anim = current.anim;
  ds.glass = current.glass;
  ds.tapSize = current.tapSize;

  root.style.setProperty('--font-scale', String((Number(current.fontScale) || 100) / 100));
  root.style.setProperty('--font-sans-active', FONT_MAP[current.font] || FONT_MAP.default);

  // Apply accent CSS variables dynamically
  const acc = ACCENT_PRESETS[current.accent] || ACCENT_PRESETS.red;
  const isInk = ds.theme === 'ink';
  root.style.setProperty('--accent', isInk && current.accent === 'indigo' ? '#D6B8A6' : acc.hex);
  root.style.setProperty('--accent-hover', acc.hover);
  root.style.setProperty('--accent-ink', isInk && current.accent === 'indigo' ? '#12100E' : acc.ink);
  root.style.setProperty('--accent-soft', acc.soft);

  // Apply background tone CSS variables dynamically
  const bg = BG_PRESETS[current.bgTone] || BG_PRESETS.paper;
  root.style.setProperty('--bg-custom', isInk ? bg.darkBg : bg.lightBg);
  root.style.setProperty('--bg-elevated-custom', isInk ? bg.darkElev : bg.lightElev);

  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(current));
  } catch {
    // Ignore
  }

  syncSnow(current.snow === 'on');
  syncBookCursor(current.bookCursor === 'on');
  syncParallax(current.parallax === 'on');
  return current;
}

// ----------------------------------------------------------------------------
// Web Audio Tap Sound Synthesizer (10 styles + volume)
// ----------------------------------------------------------------------------
let audioCtx = null;
const TONES = {
  pop:    [[0, 'sine', 380, 190, 0.004, 0.11, 0.85]],
  click:  [[0, 'triangle', 1200, 650, 0.002, 0.04, 0.65]],
  drop:   [[0, 'sine', 640, 320, 0.012, 0.19, 0.9], [0.02, 'triangle', 960, 480, 0.01, 0.12, 0.3]],
  chime:  [[0, 'sine', 523.25, 523.25, 0.01, 0.18, 0.75], [0.065, 'sine', 659.25, 659.25, 0.01, 0.22, 0.65]],
  bell:   [[0, 'sine', 880, 876, 0.008, 0.34, 0.7], [0, 'sine', 1318.5, 1314, 0.008, 0.22, 0.25]],
  bubble: [[0, 'sine', 320, 680, 0.015, 0.13, 0.85]],
  wood:   [[0, 'triangle', 290, 195, 0.003, 0.075, 0.8]],
  star:   [[0, 'sine', 659.25, 659.25, 0.01, 0.11, 0.65], [0.075, 'sine', 987.77, 987.77, 0.01, 0.16, 0.6]],
  calm:   [[0, 'sine', 440, 440, 0.018, 0.16, 0.6], [0.09, 'sine', 554.37, 554.37, 0.018, 0.22, 0.5]],
  toy:    [[0, 'triangle', 587.33, 659.25, 0.005, 0.09, 0.55]]
};

export function playTap() {
  if (current.sound !== 'on') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const vol = Math.max(0, Math.min(100, Number(current.soundVol) || 45));
    const peak = Math.max(0.008, 0.16 * (vol / 100));
    const notes = TONES[current.soundStyle] || TONES.chime;

    notes.forEach((n) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t0 = t + n[0];
      osc.type = n[1];
      osc.frequency.setValueAtTime(n[2], t0);
      if (n[3] !== n[2]) osc.frequency.exponentialRampToValueAtTime(n[3], t0 + n[5] * 0.7);
      gain.gain.setValueAtTime(0.0001, t0);
      if (n[4] > 0.0005) gain.gain.linearRampToValueAtTime(peak * n[6], t0 + n[4]);
      else gain.gain.setValueAtTime(peak * n[6], t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n[5]);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + n[5] + 0.03);
    });
  } catch {
    // Audio is optional
  }
}

// ----------------------------------------------------------------------------
// Winter Snow (warm gold/cream Hatke flakes, zero blue)
// ----------------------------------------------------------------------------
let snowCtl = null;
function syncSnow(enabled) {
  if (!enabled) {
    if (snowCtl) {
      snowCtl.stop();
      snowCtl = null;
    }
    return;
  }
  if (snowCtl || !document.body) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const c = document.createElement('canvas');
  c.id = 'hatkeSnow';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:85;';
  document.body.appendChild(c);

  const ctx = c.getContext('2d');
  let W = 0;
  let H = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const flakes = [];
  let run = true;
  let raf = 0;

  const size = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  const count = W < 640 ? 24 : 40;
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 2 + Math.random() * 3.5,
      v: 0.35 + Math.random() * 0.7,
      p: Math.random() * 6.28,
      s: 0.4 + Math.random() * 0.8,
      a: 0.35 + Math.random() * 0.4,
      star: Math.random() < 0.5
    });
  }

  const arm = (f) => {
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      ctx.moveTo(f.x - Math.cos(a) * f.r, f.y - Math.sin(a) * f.r);
      ctx.lineTo(f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r);
    }
    ctx.stroke();
  };

  const tick = () => {
    raf = 0;
    if (!run) return;
    ctx.clearRect(0, 0, W, H);
    const dark = document.documentElement.dataset.theme === 'ink';
    for (const f of flakes) {
      f.y += f.v;
      f.p += 0.015 * f.s;
      f.x += Math.sin(f.p) * 0.4;
      if (f.y > H + 8) {
        f.y = -8;
        f.x = Math.random() * W;
      }
      ctx.globalAlpha = f.a;
      if (f.star) {
        ctx.strokeStyle = dark ? '#FFD859' : '#D97706';
        ctx.lineWidth = 1.2;
        arm(f);
      } else {
        ctx.fillStyle = dark ? '#FAF6EE' : '#E23B1D';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    raf = requestAnimationFrame(tick);
  };

  window.addEventListener('resize', size);
  raf = requestAnimationFrame(tick);
  snowCtl = {
    stop() {
      run = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      c.remove();
    }
  };
}

// ----------------------------------------------------------------------------
// Book Cursor on Desktop (Hatke SVG book)
// ----------------------------------------------------------------------------
let cursorBound = false;
function syncBookCursor(enabled) {
  const root = document.documentElement;
  if (!enabled) {
    root.classList.remove('hatke-book-cursor');
    return;
  }
  if (!document.body) return;
  let el = document.getElementById('hatkeBookCursor');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hatkeBookCursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg viewBox="0 0 36 36" width="28" height="28"><path d="M5 7c0-1.1.9-2 2-2h10v24H7c-1.1 0-2-.9-2-2V7z" fill="#E23B1D" stroke="#181412" stroke-width="2"/><path d="M17 5h10c1.1 0 2 .9 2 2v20c0 1.1-.9 2-2 2H17V5z" fill="#FFD13B" stroke="#181412" stroke-width="2"/><path d="M21 5v9l2.5-2 2.5 2V5" fill="#181412"/></svg>`;
    document.body.appendChild(el);
  }
  if (cursorBound) return;
  cursorBound = true;
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)');
  document.addEventListener(
    'pointermove',
    (e) => {
      if (current.bookCursor !== 'on' || !fine.matches || e.pointerType !== 'mouse' || e.target.closest('input,textarea,select,[contenteditable="true"]')) {
        root.classList.remove('hatke-book-cursor');
        return;
      }
      el.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 4}px)`;
      root.classList.add('hatke-book-cursor');
    },
    { passive: true }
  );
  document.documentElement.addEventListener('pointerleave', () => root.classList.remove('hatke-book-cursor'));
}

// ----------------------------------------------------------------------------
// Parallax Scrolling Hook
// ----------------------------------------------------------------------------
let parallaxBound = false;
function syncParallax(enabled) {
  if (!enabled) {
    document.documentElement.style.setProperty('--parallax-offset', '0px');
    return;
  }
  if (parallaxBound) return;
  parallaxBound = true;
  window.addEventListener(
    'scroll',
    () => {
      if (current.parallax !== 'on') return;
      document.documentElement.style.setProperty('--parallax-offset', `${Math.round(window.scrollY * 0.14)}px`);
    },
    { passive: true }
  );
}

applyPrefs();
