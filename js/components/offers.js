// ============================================================================
// HATKE E-BOOKS — OFFERS SHELF (DYNAMIC COUPONS + BUNDLE + SAMPLE OFFER)
// ============================================================================

import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { getActiveBooks, getCartBooks, state } from '../services/store.js';
import { copyText, escapeHtml, showToast } from '../utils/dom.js';

export function renderOffers({ onOpenBag, onBrowseBooks } = {}) {
  const grid = document.getElementById('offersGrid');
  if (!grid) return;

  const cartBooks = getCartBooks();
  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);
  const activeBooks = getActiveBooks();
  const cheapest = Math.min(...activeBooks.map((b) => Number(b.priceInr) || 0).filter((p) => p > 0), 9);

  const activeCoupons = (state.coupons || []).filter((c) => c.active !== false);

  const offerCards = [
    {
      id: 'bundle',
      badge: 'BEST VALUE',
      title: 'Pick any 3, save 25%',
      copy: 'Mix coding zines, comics, Hindi editions and 30-day plans. The discount applies automatically in your bag.',
      howToUse: 'How to use: Add any 3 books to your Bag — 25% off unlocks automatically.',
      meta: 'Auto-applied at 3 books',
      tone: 'marigold'
    },
    ...activeCoupons.map((c, idx) => ({
      id: `coupon-${c.code}`,
      badge: 'COUPON',
      title: c.discountType === 'flat' ? `${c.code} — flat ₹${c.discountValue} off` : `${c.code} — ${c.discountPercent || c.discountValue}% off`,
      copy: c.label || `Save ${c.discountPercent || c.discountValue}% on your order.${c.expiryDate ? ` Valid till ${c.expiryDate}.` : ''}`,
      howToUse: `How to use: Copy ${c.code}, open your Bag, paste it in the Coupon field, and tap Apply.`,
      code: c.code,
      meta: c.minOrderInr ? `Orders ₹${c.minOrderInr}+` : 'All orders',
      meta2: `${c.expiryDate ? `Expires ${c.expiryDate}` : 'No expiry'} · Used ${Number(c.usedCount || 0)}${
        c.usageLimit ? ` / ${c.usageLimit}` : ''
      }`,
      tone: idx === 0 ? 'accent' : 'paper'
    })),
    {
      id: 'sample',
      badge: 'ALWAYS FREE',
      title: 'Read a sample first',
      copy: 'Every title opens a free sample chapter in the browser reader. No signup, no email required.',
      howToUse: 'How to use: Tap "Sample" on any book card to read right in your browser.',
      meta: 'All titles',
      tone: 'paper'
    }
  ];

  grid.innerHTML = offerCards
    .map((offer) => {
      const extra =
        offer.id === 'bundle'
          ? `<div class="offer-progress"><span>${
              totals.bundleActive
                ? 'Bundle unlocked'
                : `${totals.booksNeededForBundle} more book${totals.booksNeededForBundle === 1 ? '' : 's'} needed`
            }</span><span class="mono">${formatInr(totals.bundleDiscountInr)} saved</span></div>`
          : offer.code
          ? `<button type="button" class="offer-code" data-copy-code="${escapeHtml(offer.code)}">${escapeHtml(offer.code)} <span>COPY</span></button>`
          : `<span class="tag tag-marigold">From ${formatInr(cheapest)}</span>`;

      return `
        <article class="offer-card offer-${offer.tone}">
          <div class="offer-top">
            <span class="tag ${offer.tone === 'marigold' ? 'tag-marigold' : offer.tone === 'accent' ? 'tag-accent' : ''}">${escapeHtml(offer.badge)}</span>
            <span class="offer-meta mono">${escapeHtml(offer.meta)}</span>
          </div>
          <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
          <p class="offer-copy">${escapeHtml(offer.copy)}</p>
          <p class="offer-howto">${escapeHtml(offer.howToUse)}</p>
          ${offer.meta2 ? `<p class="offer-meta2 mono">${escapeHtml(offer.meta2)}</p>` : ''}
          <div class="offer-foot">
            ${extra}
            <button type="button" class="btn btn-sm ${offer.id === 'bundle' ? 'btn-primary' : ''}" data-offer-cta="${escapeHtml(offer.id)}">
              ${offer.id === 'bundle' ? 'Build my pack' : offer.id === 'sample' ? 'Open a sample' : 'Use in bag'}
            </button>
          </div>
        </article>`;
    })
    .join('');

  grid.querySelectorAll('[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copyCode, `Code ${btn.dataset.copyCode} copied`));
  });

  grid.querySelectorAll('[data-offer-cta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.offerCta;
      if (id === 'bundle') {
        onBrowseBooks?.();
        return;
      }
      if (id === 'sample') {
        const book = activeBooks[0];
        if (book) window.location.href = `reader.html?book=${encodeURIComponent(book.id)}&mode=sample`;
        return;
      }
      if (cartBooks.length > 0 && onOpenBag) {
        onOpenBag();
        return;
      }
      showToast('Add a book to your bag first, then apply the code', 'warn');
      onBrowseBooks?.();
    });
  });
}
