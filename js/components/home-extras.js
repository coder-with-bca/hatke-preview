// ============================================================================
// HATKE E-BOOKS — HOME EXTRAS (TRENDING RAIL, WHY CARDS, LIVE METRICS)
// Feature parity with the Crazy E-Book home layout, Hatke look untouched.
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { formatInr } from '../services/pricing.js';
import { getActiveBooks, state } from '../services/store.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel } from '../utils/dom.js';

function priceLabel(book) {
  return book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr);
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

export function renderWhyCards() {
  const host = document.getElementById('homeWhy');
  if (!host) return;

  const books = getActiveBooks();
  const igLink = state.settings.instagramLink || HATKE_CONFIG.instagramLink;
  const cheapest = books.length ? Math.min(...books.map((b) => Number(b.priceInr) || 0)) : 9;

  host.innerHTML = `
    <article class="why-card">
      <h4>Free sample first</h4>
      <p>Every title opens a sample chapter in the browser reader before you pay anything.</p>
    </article>
    <article class="why-card">
      <h4>Instant download</h4>
      <p>Pay by UPI, get approved, and the full file unlocks in My Library for download.</p>
    </article>
    <article class="why-card">
      <h4>From ${cheapest <= 0 ? 'Free' : formatInr(cheapest)}</h4>
      <p>Hostel-budget pricing, and any 3 books unlock the Pick-3 bundle discount automatically.</p>
    </article>
    <article class="why-card">
      <h4>Need help?</h4>
      <p>Order stuck or file missing? Message us on Instagram and we fix it the same day.</p>
      <a class="btn btn-sm" href="${escapeHtml(igLink)}" target="_blank" rel="noopener">Instagram DM</a>
    </article>
  `;
}

export function fillLiveHeroMetrics() {
  const books = getActiveBooks();
  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const prices = books.map((b) => Number(b.priceInr) || 0);
  const cheapest = prices.length ? Math.min(...prices) : 0;
  const sampleCount = books.filter((b) => Array.isArray(b.samplePages) && b.samplePages.length > 0).length;
  const bundlePct = state.settings.bundle?.percent || 25;

  set('metricBooksCount', books.length ? String(books.length) : '0');
  set('metricFromPrice', cheapest <= 0 ? 'Free' : formatInr(cheapest));
  set('metricSampleCount', String(sampleCount || books.length));
  set('metricBundlePct', `${bundlePct}% OFF`);
}
