// ============================================================================
// HATKE E-BOOKS — HOME EXTRAS
// Trending rail, "Why Hatke" stats + cards, collection fan, sale chip.
// Section order follows the reference storefront; the look stays Hatke.
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { formatInr } from '../services/pricing.js';
import { getActiveBooks, state } from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel } from '../utils/dom.js';
import { getSubjectGroups } from './catalog.js';

function priceLabel(book) {
  return book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr);
}

export function renderSaleChip() {
  const chip = document.getElementById('heroSaleChip');
  if (!chip) return;

  const expiries = (state.coupons || [])
    .filter((c) => c.active !== false && c.expiryDate)
    .map((c) => new Date(`${c.expiryDate}T23:59:59`))
    .filter((d) => !Number.isNaN(d.getTime()) && d.getTime() > Date.now());

  if (expiries.length === 0) {
    chip.hidden = true;
    return;
  }

  const soonest = new Date(Math.min(...expiries.map((d) => d.getTime())));
  const days = Math.max(0, Math.ceil((soonest.getTime() - Date.now()) / 86400000));
  chip.textContent = `Sale ends in ${days} day${days === 1 ? '' : 's'}`;
  chip.hidden = false;
}

export function renderTrendingStrip({ onOpenDetail, onBuyNow } = {}) {
  const host = document.getElementById('homeTrending');
  if (!host) return;

  const books = getActiveBooks().slice(0, 8);
  if (books.length === 0) {
    host.innerHTML = '';
    return;
  }

  host.innerHTML = `
    <div class="trending-head">
      <div>
        <div class="section-kicker">Trending Now</div>
        <h2 class="section-title" style="font-size:22px;">What students are grabbing this week</h2>
      </div>
      <a class="btn btn-sm btn-ghost" href="#books" data-route-link="books">See all books →</a>
    </div>
    <div class="trending-rail">
      ${books
        .map(
          (book) => `
        <article class="trending-card">
          <button type="button" class="trending-cover" data-trend-detail="${escapeHtml(book.id)}" aria-label="Open ${escapeHtml(book.title)}">
            ${renderBookCoverSvg(book)}
          </button>
          <div class="trending-title">${escapeHtml(book.title)}</div>
          <div class="trending-meta mono">${escapeHtml(formatLanguageLabel(book.language))} · ${priceLabel(book)}</div>
          <button type="button" class="btn btn-sm btn-primary trending-buy" data-trend-buy="${escapeHtml(book.id)}">Buy Now</button>
        </article>`
        )
        .join('')}
    </div>
  `;

  host.querySelectorAll('[data-trend-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail?.(btn.dataset.trendDetail));
  });
  host.querySelectorAll('[data-trend-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const book = books.find((b) => String(b.id) === String(btn.dataset.trendBuy));
      if (book) onBuyNow?.(book);
    });
  });
}

export function renderWhyBlock() {
  const host = document.getElementById('homeWhy');
  if (!host) return;

  const books = getActiveBooks();
  const prices = books.map((b) => Number(b.priceInr) || 0);
  const cheapest = prices.length ? Math.min(...prices) : 0;
  const freeSamples = books.filter((b) => Array.isArray(b.samplePages) && b.samplePages.length > 0).length || books.length;
  const igLink = state.settings.instagramLink || HATKE_CONFIG.instagramLink;

  host.innerHTML = `
    <div class="why-head">
      <div class="section-kicker">Why Hatke E-books</div>
      <h2 class="section-title" style="font-size:24px;">Small press, student prices.</h2>
    </div>

    <div class="why-stats">
      <div class="why-stat">
        <b>${books.length}</b>
        <span>e-books</span>
      </div>
      <div class="why-stat">
        <b>${cheapest <= 0 ? 'Free' : formatInr(cheapest)}</b>
        <span>starting price</span>
      </div>
      <div class="why-stat">
        <b>${freeSamples}</b>
        <span>free samples</span>
      </div>
    </div>

    <div class="why-grid">
      <article class="why-card">
        <h4>Free sample first</h4>
        <p>Read a sample of every book before you buy.</p>
      </article>
      <article class="why-card">
        <h4>Instant download</h4>
        <p>Your book link arrives right after payment.</p>
      </article>
      <article class="why-card">
        <h4>From ${cheapest <= 0 ? 'Free' : formatInr(cheapest)}</h4>
        <p>Hostel-budget prices, and any 3 books unlock the Pick-3 bundle.</p>
      </article>
      <a class="why-card" href="${escapeHtml(igLink)}" target="_blank" rel="noopener">
        <h4>Need help? Instagram</h4>
        <p>Message us — order or file issues get fixed the same day.</p>
      </a>
    </div>
  `;
}

export function renderCollectionFan({ onOpenDetail, onOpenCollection } = {}) {
  const host = document.getElementById('homeFan');
  if (!host) return;

  const groups = getSubjectGroups();
  const fanBooks = groups.map((group) => group.books[0]).filter(Boolean).slice(0, 7);
  if (fanBooks.length === 0) {
    host.innerHTML = '';
    return;
  }

  const mid = (fanBooks.length - 1) / 2;
  const spread = window.innerWidth < 640 ? 28 : 56;

  host.innerHTML = `
    <section class="fan-section" aria-label="Every collection in one hand">
      <div class="fan-stage">
        ${fanBooks
          .map(
            (book, i) => `
          <button
            type="button"
            class="fan-card"
            data-fan-book="${escapeHtml(book.id)}"
            style="transform: translateX(calc(-50% + ${Math.round((i - mid) * spread)}px)) rotate(${((i - mid) * (window.innerWidth < 640 ? 2.4 : 3.4)).toFixed(1)}deg); z-index: ${10 + i};"
            aria-label="Open ${escapeHtml(book.title)}"
          >${renderBookCoverSvg(book)}</button>`
          )
          .join('')}
      </div>
      <div class="fan-copy">
        <div class="section-kicker">The full shelf</div>
        <h2 class="fan-title">Every collection, in one hand.</h2>
        <p class="fan-sub">One book from each collection. Tap any cover to open it.</p>
        <a class="btn btn-primary" href="#books" data-route-link="books">Browse all books</a>
      </div>
    </section>
  `;

  host.querySelectorAll('[data-fan-book]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail?.(btn.dataset.fanBook));
  });
  host.querySelectorAll('[data-fan-shelf]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenCollection?.(btn.dataset.fanShelf));
  });
}
