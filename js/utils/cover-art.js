// ============================================================================
// HATKE E-BOOKS — PROCEDURAL EDITORIAL SVG BOOK COVERS
// Renders crisp indie-zine covers or custom cover image URLs.
// ============================================================================

import { escapeHtml, formatCategoryLabel } from './dom.js';

function resolveCoverBg(book) {
  const raw = String(book.coverBg || '').trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  if (/dark|950|900|ink/i.test(raw)) return '#181412';
  if (/marigold|amber|yellow|gold/i.test(raw)) return '#FFF5CC';
  if (/vermilion|red|rose|orange/i.test(raw)) return '#FFE8D9';
  return book.palette?.bg || '#FFF1D6';
}

function isDarkHex(hex) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

export function renderBookCoverSvg(book) {
  if (book.coverUrl) {
    return `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)} cover" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
  }

  const bg = resolveCoverBg(book);
  const darkBg = isDarkHex(bg);
  const pal = {
    bg,
    primary: book.palette?.primary || '#E23B1D',
    secondary: book.palette?.secondary || '#FFD13B',
    ink: darkBg ? '#FAF6EE' : (book.palette?.ink || '#181412')
  };

  const displayTitle = String(book.title || 'Hatke E-book');
  const titleWords = displayTitle.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of titleWords) {
    if ((current + ' ' + word).trim().length > 15 && current) {
      lines.push(current);
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current);
  const displayLines = lines.slice(0, 4);

  const catLabel = escapeHtml(formatCategoryLabel(book.category).toUpperCase().slice(0, 18));
  const coverLabel = escapeHtml(String(book.coverLabel || 'HATKE E-BOOK').toUpperCase().slice(0, 14));
  const priceText = book.free || Number(book.priceInr) <= 0 ? 'FREE' : `₹${Math.round(Number(book.priceInr) || 0)}`;

  return `
    <svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(displayTitle)} cover art">
      <rect width="300" height="400" fill="${pal.bg}" />
      <rect x="0" y="0" width="16" height="400" fill="${darkBg ? '#E23B1D' : '#181412'}" />
      <circle cx="248" cy="76" r="54" fill="${pal.secondary}" opacity="0.24" />
      <rect x="34" y="62" width="146" height="24" rx="12" fill="${pal.primary}" />
      <text x="107" y="78" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#FFFFFF">${catLabel}</text>

      <g transform="translate(34, 102)">
        ${displayLines
          .map(
            (line, idx) =>
              `<text x="0" y="${idx * 34 + 28}" font-family="system-ui, sans-serif" font-weight="800" font-size="26" fill="${pal.ink}" letter-spacing="-0.6">${escapeHtml(line)}</text>`
          )
          .join('')}
      </g>

      <path d="M34 268 H274" stroke="${pal.ink}" stroke-width="2" stroke-dasharray="5 5" />
      <rect x="34" y="286" width="240" height="58" rx="10" fill="${darkBg ? '#26201C' : '#FFFFFF'}" stroke="${pal.ink}" stroke-width="2" />
      <text x="48" y="310" font-family="monospace" font-size="11" font-weight="700" fill="${pal.primary}">HATKE STUDENT PRESS</text>
      <text x="48" y="330" font-family="sans-serif" font-size="13" font-weight="700" fill="${pal.ink}">${book.pageCount || 32} Pages • Instant Reader</text>

      <rect x="34" y="362" width="124" height="22" rx="6" fill="#FFD13B" stroke="#181412" stroke-width="1.5" />
      <text x="96" y="377" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="800" fill="#181412">${coverLabel}</text>
      <text x="274" y="378" text-anchor="end" font-family="monospace" font-size="16" font-weight="800" fill="${pal.ink}">${priceText}</text>
    </svg>
  `;
}
