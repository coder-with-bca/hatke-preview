// ============================================================================
// HATKE E-BOOKS — INTERACTIVE HERO FEATURED DECK
// ============================================================================

import { formatInr } from '../services/pricing.js';
import { addToCart, state } from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel, showToast } from '../utils/dom.js';

export function renderHeroDeck({ onOpenDetail, onOpenCart }) {
  const container = document.getElementById('heroDeckPanel');
  if (!container) return;

  const featured = state.books.filter((b) => b.isFeatured);
  const picks = featured.length > 0 ? featured.slice(0, 3) : state.books.slice(0, 3);
  if (picks.length === 0) return;

  const activeIdx = Math.min(state.heroIndex, picks.length - 1);
  const book = picks[activeIdx];
  const inCart = state.cartIds.includes(book.id);

  container.innerHTML = `
    <div class="deck-header">
      <span class="tag tag-marigold">HATKE PICK #${activeIdx + 1}</span>
      <div class="deck-tabs" role="tablist" aria-label="Featured ebooks">
        ${picks
          .map(
            (b, i) => `
          <button
            type="button"
            class="deck-tab ${i === activeIdx ? 'is-active' : ''}"
            data-hero-tab="${i}"
            role="tab"
            aria-selected="${i === activeIdx}"
          >0${i + 1}</button>`
          )
          .join('')}
      </div>
    </div>

    <div class="deck-stage">
      <div class="deck-cover-wrap">
        ${renderBookCoverSvg(book)}
      </div>
      <div class="deck-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tag-cobalt">${escapeHtml(formatLanguageLabel(book.language))}</span>
          <span class="tag">${book.pageCount || 32}p</span>
        </div>
        <h3 class="deck-title">${escapeHtml(book.title)}</h3>
        <p class="deck-desc">${escapeHtml(book.subtitle)}</p>
        <div class="deck-price-line">
          <span class="price-now">${formatInr(book.priceInr)}</span>
          <span class="price-mrp">${formatInr(book.mrpInr)}</span>
          <span class="tag tag-mint">★ ${book.rating || '4.9'}</span>
        </div>
        <div class="deck-actions">
          <button type="button" class="btn btn-primary btn-sm" data-hero-add="${escapeHtml(book.id)}">
            ${inCart ? 'In Bag ✓' : 'Add to Bag'}
          </button>
          <a class="btn btn-sm" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
            Free Sample
          </a>
          <button type="button" class="btn btn-ghost btn-sm" data-hero-detail="${escapeHtml(book.id)}">
            Details
          </button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-hero-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.heroIndex = Number(btn.dataset.heroTab);
      renderHeroDeck({ onOpenDetail, onOpenCart });
    });
  });

  const addBtn = container.querySelector('[data-hero-add]');
  addBtn?.addEventListener('click', () => {
    const id = addBtn.dataset.heroAdd;
    if (state.cartIds.includes(id)) {
      onOpenCart();
      return;
    }
    addToCart(id);
    showToast(`Added "${book.title}" to your bag`, 'success');
  });

  const detailBtn = container.querySelector('[data-hero-detail]');
  detailBtn?.addEventListener('click', () => onOpenDetail(detailBtn.dataset.heroDetail));
}
