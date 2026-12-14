// ============================================================================
// HATKE E-BOOKS — COLLECTIONS, PICK-3 BUNDLE BUILDER & CATALOG SHELF
// ============================================================================

import { COLLECTIONS } from '../data/sample-catalog.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import {
  addToCart,
  getCartBooks,
  getFilteredBooks,
  setFilter,
  state,
  toggleWishlist
} from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatCategoryLabel, formatLanguageLabel, showToast } from '../utils/dom.js';

export function renderCollections() {
  const grid = document.getElementById('collectionsGrid');
  if (!grid) return;

  grid.innerHTML = COLLECTIONS.map((col) => {
    const count = state.books.filter((b) => b.category === col.id).length;
    const active = state.filters.category === col.id;
    return `
      <button
        type="button"
        class="collection-card ${active ? 'is-selected' : ''}"
        data-collection="${escapeHtml(col.id)}"
      >
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
          <span class="collection-icon" style="background:${col.accent};color:${col.accent === '#FFD13B' ? '#181412' : '#FFFFFF'};">
            ${escapeHtml(col.badge)}
          </span>
          <span class="tag">${count} books</span>
        </div>
        <div>
          <h3 class="collection-title">${escapeHtml(col.title)}</h3>
          <p class="collection-sub">${escapeHtml(col.subtitle)}</p>
        </div>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('[data-collection]').forEach((card) => {
    card.addEventListener('click', () => {
      const nextCat = state.filters.category === card.dataset.collection ? 'all' : card.dataset.collection;
      setFilter({ category: nextCat });
      document.getElementById('catalogSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

export function renderBundleBanner({ onOpenCart }) {
  const banner = document.getElementById('bundleBanner');
  if (!banner) return;

  const cartBooks = getCartBooks();
  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);
  const minBooks = state.settings.bundle?.minBooks || 3;

  const slots = Array.from({ length: minBooks }, (_, i) => {
    const book = cartBooks[i];
    if (book) {
      return `<div class="bundle-slot is-filled" title="${escapeHtml(book.title)}">${formatInr(book.priceInr)}</div>`;
    }
    return `<div class="bundle-slot">+${i + 1}</div>`;
  }).join('');

  banner.innerHTML = `
    <div>
      <span class="tag tag-marigold">PICK-${minBooks} HATKE BUNDLE • ${totals.bundlePercent}% OFF</span>
      <h3 style="margin-top:6px;font-size:19px;">
        ${
          totals.bundleActive
            ? `Bundle unlocked! You're saving ${formatInr(totals.bundleDiscountInr)} automatically.`
            : `Pick any ${totals.booksNeededForBundle} more e-book${totals.booksNeededForBundle > 1 ? 's' : ''} to unlock ${totals.bundlePercent}% off.`
        }
      </h3>
      <p style="font-size:13px;color:var(--ink-muted);">
        Mix coding guides, 30-day plans, Hindi editions, or comics — discount applies automatically in your bag.
      </p>
    </div>

    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
      <div class="bundle-slots" aria-label="Bundle progress slots">${slots}</div>
      <button type="button" class="btn ${totals.bundleActive ? 'btn-primary' : ''}" id="bundleOpenCartBtn">
        ${cartBooks.length > 0 ? `View Bag (${cartBooks.length})` : 'Start Picking'}
      </button>
    </div>
  `;

  document.getElementById('bundleOpenCartBtn')?.addEventListener('click', () => {
    if (cartBooks.length > 0) onOpenCart();
    else document.getElementById('catalogSection')?.scrollIntoView({ behavior: 'smooth' });
  });
}

export function renderCatalog({ onOpenDetail, onOpenCart }) {
  const grid = document.getElementById('bookGrid');
  const countEl = document.getElementById('catalogResultCount');
  const pillsWrap = document.getElementById('categoryPills');
  const langWrap = document.getElementById('languagePills');
  if (!grid) return;

  if (pillsWrap) {
    const categories = [
      { id: 'all', label: 'All Books' },
      { id: 'coding', label: 'Coding & Tech' },
      { id: 'plans', label: '30-Day Plans' },
      { id: 'comics', label: 'Indie Comics' },
      { id: 'growth', label: 'Focus & Mind' }
    ];
    pillsWrap.innerHTML = categories
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-pill ${state.filters.category === cat.id ? 'is-active' : ''}"
          data-filter-cat="${cat.id}"
        >${cat.label}</button>`
      )
      .join('');

    pillsWrap.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => setFilter({ category: btn.dataset.filterCat }));
    });
  }

  if (langWrap) {
    const langs = [
      { id: 'all', label: 'All Languages' },
      { id: 'en', label: 'English' },
      { id: 'hi', label: 'Hindi' },
      { id: 'bilingual', label: 'HI + EN' }
    ];
    langWrap.innerHTML = langs
      .map(
        (l) => `
        <button
          type="button"
          class="filter-pill ${state.filters.language === l.id ? 'is-active' : ''}"
          data-filter-lang="${l.id}"
        >${l.label}</button>`
      )
      .join('');

    langWrap.querySelectorAll('[data-filter-lang]').forEach((btn) => {
      btn.addEventListener('click', () => setFilter({ language: btn.dataset.filterLang }));
    });
  }

  const books = getFilteredBooks();
  if (countEl) {
    countEl.textContent = `${books.length} title${books.length === 1 ? '' : 's'} shown`;
  }

  if (books.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1 / -1;">
        <h3>No matching e-books found</h3>
        <p style="color:var(--ink-muted);margin:8px 0 16px;">Try clearing your search or switching back to all categories.</p>
        <button type="button" class="btn btn-primary" id="resetFiltersBtn">Reset All Filters</button>
      </div>
    `;
    document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
      const searchInput = document.getElementById('catalogSearchInput');
      if (searchInput) searchInput.value = '';
      setFilter({ search: '', category: 'all', language: 'all', sort: 'featured' });
    });
    return;
  }

  grid.innerHTML = books
    .map((book) => {
      const inCart = state.cartIds.includes(book.id);
      const saved = state.wishlistIds.includes(book.id);
      const discountPct = book.mrpInr > book.priceInr
        ? Math.round(((book.mrpInr - book.priceInr) / book.mrpInr) * 100)
        : 0;

      return `
        <article class="book-card" data-book-id="${escapeHtml(book.id)}">
          <div style="position:relative;">
            <button type="button" class="book-cover-btn" data-detail="${escapeHtml(book.id)}" aria-label="View details for ${escapeHtml(book.title)}">
              ${renderBookCoverSvg(book)}
            </button>
            <span class="tag tag-cobalt book-lang-float">${escapeHtml(formatLanguageLabel(book.language))}</span>
            <button
              type="button"
              class="book-wish-float ${saved ? 'is-saved' : ''}"
              data-wish="${escapeHtml(book.id)}"
              aria-label="${saved ? 'Remove from saved' : 'Save book'}"
              aria-pressed="${saved}"
            >${saved ? '♥' : '♡'}</button>
          </div>

          <div class="book-body">
            <div class="book-meta-row">
              <span>${escapeHtml(formatCategoryLabel(book.category))}</span>
              <span>${book.pageCount || 32}p • ★ ${book.rating || '4.8'}</span>
            </div>
            <h3 class="book-title">${escapeHtml(book.title)}</h3>
            <p class="book-sub">${escapeHtml(book.subtitle)}</p>

            <div class="book-footer">
              <div class="book-price-row">
                <div style="display:flex;align-items:baseline;gap:7px;">
                  <span class="price-now">${formatInr(book.priceInr)}</span>
                  <span class="price-mrp">${formatInr(book.mrpInr)}</span>
                </div>
                ${discountPct > 0 ? `<span class="tag tag-marigold">${discountPct}% OFF</span>` : ''}
              </div>
              <div class="book-actions">
                <a class="btn btn-sm" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
                  Sample
                </a>
                <button type="button" class="btn btn-sm ${inCart ? 'btn-cobalt' : 'btn-primary'}" data-add-cart="${escapeHtml(book.id)}">
                  ${inCart ? 'In Bag ✓' : 'Add +'}
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail(btn.dataset.detail));
  });

  grid.querySelectorAll('[data-wish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const added = toggleWishlist(btn.dataset.wish);
      showToast(added ? 'Saved to Wishlist' : 'Removed from Wishlist');
    });
  });

  grid.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.addCart;
      if (state.cartIds.includes(id)) {
        onOpenCart();
        return;
      }
      addToCart(id);
      const book = state.books.find((b) => b.id === id);
      showToast(`Added "${book?.title || 'Book'}" to bag`, 'success');
    });
  });
}
