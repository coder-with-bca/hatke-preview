// ============================================================================
// HATKE E-BOOKS — HOME HERO & INTERACTIVE FEATURED DECK
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { formatInr } from '../services/pricing.js';
import { addToCart, getActiveBooks, getBookRatingStats, state } from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel, showToast } from '../utils/dom.js';

export function renderHeroDeck({ onOpenDetail, onOpenBag, onBuyNow }) {
  const titleEl = document.getElementById('heroTitleText');
  if (titleEl) {
    titleEl.textContent = state.settings.heroTitle || HATKE_CONFIG.heroTitle;
  }

  const container = document.getElementById('heroDeckPanel');
  if (!container) return;

  const active = getActiveBooks();
  const featuredId = state.settings.featuredBookId;
  const primary = featuredId ? active.find((b) => String(b.id) === String(featuredId)) : null;
  const others = active.filter((b) => b.isFeatured && (!primary || String(b.id) !== String(primary.id)));
  const picks = [...(primary ? [primary] : []), ...others];
  // Always offer four featured picks: fill from the rest of the shelf.
  active.forEach((book) => {
    if (picks.length < 4 && !picks.some((p) => String(p.id) === String(book.id))) picks.push(book);
  });
  if (picks.length === 0) picks.push(...active.slice(0, 4));
  const finalPicks = picks.slice(0, 4);

  if (finalPicks.length === 0) {
    container.innerHTML = `<div class="empty-state"><h3>No books available yet</h3></div>`;
    return;
  }

  const activeIdx = Math.min(state.heroIndex, finalPicks.length - 1);
  const book = finalPicks[activeIdx];
  const inCart = state.cartIds.some((id) => String(id) === String(book.id));
  const stats = getBookRatingStats(book.id);

  container.innerHTML = `
    <div class="deck-header">
      <span class="tag tag-marigold">HATKE FEATURED #${activeIdx + 1}</span>
      <div class="deck-arrows">
        <button type="button" class="deck-arrow" data-hero-nav="-1" aria-label="Previous featured e-book">‹</button>
        <button type="button" class="deck-arrow" data-hero-nav="1" aria-label="Next featured e-book">›</button>
      </div>
      <div class="deck-tabs" role="tablist" aria-label="Featured e-books">
        ${finalPicks
          .map(
            (b, i) => `
          <button
            type="button"
            class="deck-tab ${i === activeIdx ? 'is-active' : ''}"
            data-hero-tab="${i}"
            role="tab"
            aria-selected="${i === activeIdx}"
            aria-label="Featured pick ${i + 1}: ${escapeHtml(b.title)}"
          >0${i + 1}</button>`
          )
          .join('')}
      </div>
    </div>

    <div class="deck-stage">
      <button type="button" class="deck-cover-wrap" data-hero-detail="${escapeHtml(book.id)}" aria-label="Open ${escapeHtml(book.title)} details" style="padding:0;cursor:pointer;">
        ${renderBookCoverSvg(book)}
      </button>
      <div class="deck-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tag-accent-soft">${escapeHtml(formatLanguageLabel(book.language))}</span>
          <span class="tag">${book.pageCount || 32}p</span>
        </div>
        <h3 class="deck-title">${escapeHtml(book.title)}</h3>
        <p class="deck-desc">${escapeHtml(book.subtitle || book.description)}</p>
        <div class="deck-price-line">
          <span class="price-now">${book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr)}</span>
          ${Number(book.mrpInr) > Number(book.priceInr) ? `<span class="price-mrp">${formatInr(book.mrpInr)}</span>` : ''}
          <span class="tag tag-mint">★ ${stats.rating} (${stats.reviewCount})</span>
        </div>
        <div class="deck-actions">
          <button type="button" class="btn btn-primary btn-sm" data-hero-add="${escapeHtml(book.id)}">
            ${inCart ? 'In Bag ✓' : 'Add to Bag'}
          </button>
          <a class="btn btn-sm" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
            Free Sample
          </a>
          <button type="button" class="btn btn-marigold btn-sm" data-hero-buy="${escapeHtml(book.id)}">
            Buy Now
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-hero-detail="${escapeHtml(book.id)}">
            Details
          </button>
        </div>
      </div>
    </div>
  `;

  const stepTo = (dir) => {
    const next = (activeIdx + dir + finalPicks.length) % finalPicks.length;
    state.heroIndex = next;
    renderHeroDeck({ onOpenDetail, onOpenBag, onBuyNow });
  };

  container.querySelectorAll('[data-hero-nav]').forEach((btn) => {
    btn.addEventListener('click', () => stepTo(Number(btn.dataset.heroNav)));
  });

  let touchX = null;
  container.ontouchstart = (event) => {
    touchX = event.touches[0]?.clientX ?? null;
  };
  container.ontouchend = (event) => {
    if (touchX === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchX) - touchX;
    touchX = null;
    if (Math.abs(dx) > 40) stepTo(dx < 0 ? 1 : -1);
  };

  container.querySelectorAll('[data-hero-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.heroIndex = Number(btn.dataset.heroTab);
      renderHeroDeck({ onOpenDetail, onOpenBag, onBuyNow });
    });
  });

  container.querySelectorAll('[data-hero-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pick = finalPicks.find((b) => String(b.id) === String(btn.dataset.heroBuy));
      if (pick) onBuyNow?.(pick);
    });
  });

  const addBtn = container.querySelector('[data-hero-add]');
  addBtn?.addEventListener('click', () => {
    const id = addBtn.dataset.heroAdd;
    if (state.cartIds.some((cid) => String(cid) === String(id))) {
      onOpenBag?.();
      return;
    }
    addToCart(id);
    showToast(`Added "${book.title}" to your bag`, 'success');
  });

  container.querySelectorAll('[data-hero-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail(btn.dataset.heroDetail));
  });
}
