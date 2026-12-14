// ============================================================================
// HATKE E-BOOKS — READER / UI PREFERENCES (accent, text size, motion, sound)
// Stored locally, applied to <html> data attributes so CSS can react.
// ============================================================================

const KEY = 'hatke-prefs-v1';

export const DEFAULT_PREFS = {
  accent: 'vermilion', // vermilion | marigold | ink
  fontScale: 100, // 90 | 100 | 110 | 120
  motion: 'on', // on | off
  sound: 'off' // on | off
};

export function readPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULT_PREFS, ...raw };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

let current = readPrefs();

export function getPrefs() {
  return current;
}

export function applyPrefs(patch = {}) {
  current = { ...current, ...patch };
  const root = document.documentElement;
  root.dataset.accent = current.accent;
  root.dataset.motion = current.motion;
  root.dataset.sound = current.sound;
  root.style.setProperty('--font-scale', String(Number(current.fontScale) / 100));
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
  return current;
}

export function setPref(key, value) {
  return applyPrefs({ [key]: value });
}

// Small paper-tap click, only when the reader turns sound on.
let audioCtx = null;
export function playTap(kind = 'tap') {
  if (current.sound !== 'on') return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'success' ? 660 : 420, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Audio is a nicety, never a blocker
  }
}

applyPrefs();
