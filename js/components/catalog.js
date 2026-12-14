// ============================================================================
// HATKE E-BOOKS — CATALOGUE, SEARCH, FILTERS & COLLECTIONS PAGE
// ============================================================================

import { COLLECTIONS } from '../data/sample-catalog.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import {
  addToCart,
  getActiveBooks,
  getBookRatingStats,
  getCartBooks,
  getFilteredBooks,
  setFilter,
  state,
  toggleWishlist
} from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatCategoryLabel, formatLanguageLabel, showToast } from '../utils/dom.js';

let activeCollectionId = null;
let viewMode = 'grid';

export function setSelectedCollection(catId) {
  activeCollectionId = catId || null;
}

function getCollectionMeta(catId) {
  const found = COLLECTIONS.find((c) => c.id === catId);
  if (found) return found;
  return {
    id: catId,
    badge: String(catId).slice(0, 6).toUpperCase(),
    title: formatCategoryLabel(catId),
    subtitle: 'Handpicked student e-books in this shelf.',
    accent: '#E23B1D'
  };
}

export function renderBookCard(book) {
  const inCart = state.cartIds.some((id) => String(id) === String(book.id));
  const saved = state.wishlistIds.some((id) => String(id) === String(book.id));
  const stats = getBookRatingStats(book.id);
  const isFree = Boolean(book.free) || Number(book.priceInr) <= 0;
  const discountPct =
    !isFree && Number(book.mrpInr) > Number(book.priceInr)
      ? Math.round(((book.mrpInr - book.priceInr) / book.mrpInr) * 100)
      : 0;

  return `
    <article class="book-card" data-book-id="${escapeHtml(book.id)}">
      <div style="position:relative;">
        <button type="button" class="book-cover-btn" data-detail="${escapeHtml(book.id)}" aria-label="View details for ${escapeHtml(book.title)}">
          ${renderBookCoverSvg(book)}
        </button>
        <span class="tag tag-accent-soft book-lang-float">${escapeHtml(formatLanguageLabel(book.language))}</span>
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
          <span>${book.pageCount || 32}p • ★ ${stats.rating} (${stats.reviewCount})</span>
        </div>
        <h3 class="book-title">${escapeHtml(book.title)}</h3>
        <p class="book-sub">${escapeHtml(book.subtitle || book.description)}</p>

        <div class="book-footer">
          <div class="book-price-row">
            <div style="display:flex;align-items:baseline;gap:7px;">
              <span class="price-now">${isFree ? 'Free' : formatInr(book.priceInr)}</span>
              ${!isFree && Number(book.mrpInr) > Number(book.priceInr) ? `<span class="price-mrp">${formatInr(book.mrpInr)}</span>` : ''}
              ${!isFree && Number(book.mrpInr) > Number(book.priceInr) ? `<span class="book-saving">↓ ${formatInr(Number(book.mrpInr) - Number(book.priceInr))} off</span>` : ''}
            </div>
            ${discountPct > 0 ? `<span class="tag tag-marigold">${discountPct}% OFF</span>` : isFree ? `<span class="tag tag-mint">FREE</span>` : ''}
          </div>
          <div class="book-actions">
            <a class="btn btn-sm" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
              Sample
            </a>
            <button type="button" class="btn btn-sm ${inCart ? 'btn-marigold' : 'btn-primary'}" data-add-cart="${escapeHtml(book.id)}">
              ${inCart ? 'In Bag ✓' : 'Add to Bag'}
            </button>
            <button type="button" class="btn btn-sm btn-buy-now" data-buy-now="${escapeHtml(book.id)}">
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function bindBookCardEvents(root, { onOpenDetail, onOpenBag, onBuyNow }) {
  root.querySelectorAll('[data-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail(btn.dataset.detail));
  });

  root.querySelectorAll('[data-wish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const added = toggleWishlist(btn.dataset.wish);
      showToast(added ? 'Saved to Saved Books' : 'Removed from Saved Books');
    });
  });

  root.querySelectorAll('[data-buy-now]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const book = state.books.find((b) => String(b.id) === String(btn.dataset.buyNow));
      if (book) onBuyNow?.(book);
    });
  });

  root.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.addCart;
      if (state.cartIds.some((cid) => String(cid) === String(id))) {
        onOpenBag?.();
        return;
      }
      addToCart(id);
      const book = state.books.find((b) => String(b.id) === String(id));
      showToast(`Added "${book?.title || 'Book'}" to bag`, 'success');
    });
  });
}

export function renderCollections({ onOpenDetail, onOpenBag, onBuyNow } = {}) {
  const host = document.getElementById('collectionsContainer');
  if (!host) return;

  const activeBooks = getActiveBooks();
  const catIds = Array.from(new Set(activeBooks.map((b) => b.category).filter(Boolean)));

  if (activeCollectionId && catIds.includes(activeCollectionId)) {
    const meta = getCollectionMeta(activeCollectionId);
    const books = activeBooks.filter((b) => b.category === activeCollectionId);
    const totalPrice = books.reduce((s, b) => s + (Number(b.priceInr) || 0), 0);

    host.innerHTML = `
      <div class="collection-detail-bar">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="backToCollectionsBtn">← All Collections</button>
          <div>
            <span class="tag tag-marigold">${escapeHtml(meta.badge)}</span>
            <h2 style="font-size:22px;margin-top:4px;">${escapeHtml(meta.title)}</h2>
            <p style="font-size:13px;color:var(--ink-muted);">${escapeHtml(meta.subtitle)} · ${books.length} book${books.length === 1 ? '' : 's'}</p>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="addCollectionSetBtn">
          Add all ${books.length} to Bag (${formatInr(totalPrice)})
        </button>
      </div>
      <div class="book-grid" id="collectionBooksGrid" style="margin-top:18px;">
        ${books.map(renderBookCard).join('')}
      </div>
    `;

    document.getElementById('backToCollectionsBtn')?.addEventListener('click', () => {
      activeCollectionId = null;
      renderCollections({ onOpenDetail, onOpenBag, onBuyNow });
      window.scrollTo({ top: 0, behavior: 'auto' });
    });

    document.getElementById('addCollectionSetBtn')?.addEventListener('click', () => {
      let added = 0;
      books.forEach((b) => {
        if (addToCart(b.id)) added++;
      });
      showToast(added ? `Added ${added} book${added === 1 ? '' : 's'} to your bag` : 'All books in this collection are already in your bag', 'success');
    });

    const grid = document.getElementById('collectionBooksGrid');
    if (grid) bindBookCardEvents(grid, { onOpenDetail, onOpenBag, onBuyNow });
    return;
  }

  if (catIds.length === 0) {
    host.innerHTML = `<div class="empty-state"><h3>No collections available</h3><p style="color:var(--ink-muted);margin-top:6px;">Books added in Admin appear in their category shelves automatically.</p></div>`;
    return;
  }

  host.innerHTML = `
    <div class="collections-grid">
      ${catIds
        .map((catId) => {
          const meta = getCollectionMeta(catId);
          const books = activeBooks.filter((b) => b.category === catId);
          const prices = books.map((b) => Number(b.priceInr) || 0);
          const minPrice = prices.length ? Math.min(...prices) : 0;
          const fanBooks = books.slice(0, 3);

          return `
            <button type="button" class="collection-card" data-collection="${escapeHtml(catId)}">
              <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:8px;">
                <span class="collection-icon" style="background:${meta.accent};color:${meta.accent === '#FFD13B' ? '#181412' : '#FFFFFF'};">
                  ${escapeHtml(meta.badge)}
                </span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                  <span class="tag">${books.length} ${books.length === 1 ? 'book' : 'books'}</span>
                  <span class="tag tag-marigold">From ${minPrice <= 0 ? 'Free' : formatInr(minPrice)}</span>
                </div>
              </div>
              <div>
                <h3 class="collection-title">${escapeHtml(meta.title)}</h3>
                <p class="collection-sub">${escapeHtml(meta.subtitle)}</p>
              </div>
              <div class="collection-fan" aria-hidden="true">
                ${fanBooks
                  .map(
                    (fb, idx) => `<div class="collection-fan-card fan-pos-${idx}">${renderBookCoverSvg(fb)}</div>`
                  )
                  .join('')}
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  host.querySelectorAll('[data-collection]').forEach((card) => {
    card.addEventListener('click', () => {
      activeCollectionId = card.dataset.collection;
      renderCollections({ onOpenDetail, onOpenBag, onBuyNow });
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  });
}

export function renderBundleBanner({ onOpenBag, onBrowseBooks } = {}) {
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
    if (cartBooks.length > 0) onOpenBag?.();
    else onBrowseBooks?.();
  });
}

export function renderCatalog({ onOpenDetail, onOpenBag, onBuyNow } = {}) {
  const grid = document.getElementById('bookGrid');
  const countEl = document.getElementById('catalogResultCount');
  const pillsWrap = document.getElementById('categoryPills');
  const langWrap = document.getElementById('languagePills');
  const sortSelect = document.getElementById('catalogSortSelect');
  const searchInput = document.getElementById('catalogSearchInput');
  if (!grid) return;

  grid.classList.toggle('is-slider', viewMode === 'slider');
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    const on = btn.dataset.viewMode === viewMode;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.onclick = () => {
      viewMode = btn.dataset.viewMode;
      renderCatalog({ onOpenDetail, onOpenBag, onBuyNow });
    };
  });
  const wishBtn = document.getElementById('catalogWishBtn');
  if (wishBtn) wishBtn.onclick = () => { location.hash = '#saved'; };
  const bagBtn = document.getElementById('catalogBagBtn');
  if (bagBtn) bagBtn.onclick = () => onOpenBag?.();
  const wishCount = document.getElementById('catalogWishCount');
  if (wishCount) wishCount.textContent = String(state.wishlistIds.length);
  const bagCount = document.getElementById('catalogBagCount');
  if (bagCount) bagCount.textContent = String(state.cartIds.length);

  if (sortSelect && sortSelect.value !== state.filters.sort) {
    sortSelect.value = state.filters.sort;
  }
  if (searchInput && searchInput.value !== state.filters.search) {
    searchInput.value = state.filters.search;
  }

  const activeBooks = getActiveBooks();
  const dynamicCats = Array.from(new Set(activeBooks.map((b) => b.category).filter(Boolean)));

  if (pillsWrap) {
    const catCounts = activeBooks.reduce((acc, b) => {
      const key = b.category || 'all';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    const categories = [
      { id: 'all', label: 'All Books', count: activeBooks.length },
      ...dynamicCats.map((c) => ({ id: c, label: formatCategoryLabel(c), count: catCounts[c] || 0 }))
    ];
    pillsWrap.innerHTML = categories
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-pill ${state.filters.category === cat.id ? 'is-active' : ''}"
          data-filter-cat="${escapeHtml(cat.id)}"
        >${escapeHtml(cat.label)}<span class="filter-count">${cat.count}</span></button>`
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
      if (searchInput) searchInput.value = '';
      setFilter({ search: '', category: 'all', language: 'all', sort: 'featured' });
    });
    return;
  }

  grid.innerHTML = books.map(renderBookCard).join('');
  bindBookCardEvents(grid, { onOpenDetail, onOpenBag, onBuyNow });
}
