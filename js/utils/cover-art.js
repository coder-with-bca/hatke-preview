// ============================================================================
// HATKE E-BOOKS — PROCEDURAL EDITORIAL SVG BOOK COVERS
// Renders crisp indie-zine covers when Supabase Storage covers aren't uploaded.
// ============================================================================

import { escapeHtml, formatCategoryLabel, formatLanguageLabel } from './dom.js';

export function renderBookCoverSvg(book) {
  if (book.coverUrl) {
    return `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)} cover" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
  }

  const pal = book.palette || { bg: '#FFF1D6', primary: '#E23B1D', secondary: '#E23B1D', ink: '#181412' };
  const titleWords = String(book.title || 'Hatke E-book').split(/\s+/);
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

  const catLabel = escapeHtml(formatCategoryLabel(book.category).toUpperCase());
  const langLabel = escapeHtml(formatLanguageLabel(book.language).toUpperCase());

  return `
    <svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(book.title)} cover art">
      <rect width="300" height="400" fill="${pal.bg}" />
      <rect x="0" y="0" width="16" height="400" fill="${pal.ink}" />
      <circle cx="248" cy="76" r="54" fill="${pal.secondary}" opacity="0.22" />
      <rect x="34" y="24" width="118" height="24" rx="12" fill="${pal.primary}" />
      <text x="93" y="40" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#FFFFFF">${catLabel}</text>
      <rect x="218" y="24" width="60" height="24" rx="12" fill="#FFFFFF" stroke="${pal.ink}" stroke-width="1.5" />
      <text x="248" y="40" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="${pal.ink}">${langLabel}</text>

      <g transform="translate(34, 86)">
        ${displayLines
          .map(
            (line, idx) =>
              `<text x="0" y="${idx * 34 + 28}" font-family="system-ui, sans-serif" font-weight="800" font-size="27" fill="${pal.ink}" letter-spacing="-0.6">${escapeHtml(line)}</text>`
          )
          .join('')}
      </g>

      <path d="M34 266 H274" stroke="${pal.ink}" stroke-width="2" stroke-dasharray="5 5" />
      <rect x="34" y="286" width="240" height="58" rx="10" fill="#FFFFFF" stroke="${pal.ink}" stroke-width="2" />
      <text x="48" y="310" font-family="monospace" font-size="11" font-weight="700" fill="${pal.primary}">HATKE STUDENT PRESS</text>
      <text x="48" y="330" font-family="sans-serif" font-size="13" font-weight="700" fill="${pal.ink}">${book.pageCount || 32} Pages • Instant Reader</text>

      <rect x="34" y="362" width="104" height="22" rx="6" fill="#FFD13B" stroke="${pal.ink}" stroke-width="1.5" />
      <text x="86" y="377" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="800" fill="#181412">DEMO COVER</text>
      <text x="274" y="378" text-anchor="end" font-family="monospace" font-size="16" font-weight="800" fill="${pal.ink}">₹${book.priceInr}</text>
    </svg>
  `;
}
