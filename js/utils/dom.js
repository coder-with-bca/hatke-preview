// ============================================================================
// HATKE E-BOOKS — DOM & UI HELPERS
// ============================================================================

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatLanguageLabel(lang) {
  const l = String(lang || '').toLowerCase();
  if (l === 'hi' || l === 'hindi') return 'Hindi';
  if (l === 'bilingual' || l === 'hi + en') return 'HI + EN';
  return 'English';
}

export function formatCategoryLabel(category) {
  const map = {
    coding: 'Coding & Tech',
    plans: '30-Day Plans',
    comics: 'Indie Comics',
    growth: 'Focus & Mind'
  };
  return map[category] || category || 'E-Book';
}

export function showToast(message, variant = 'default') {
  let stack = document.getElementById('toastStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toastStack';
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast ${variant === 'success' ? 'is-success' : variant === 'warn' ? 'is-warn' : ''}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3200);
}

export function copyText(text, successMessage = 'Copied!') {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => showToast(successMessage, 'success'))
      .catch(() => fallbackCopy(text, successMessage));
  }
  return fallbackCopy(text, successMessage);
}

function fallbackCopy(text, successMessage) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
    showToast(successMessage, 'success');
  } finally {
    area.remove();
  }
  return Promise.resolve();
}

export function bindEscapeClose(onClose) {
  const handler = (event) => {
    if (event.key === 'Escape') onClose();
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
