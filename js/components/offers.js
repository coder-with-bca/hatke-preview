// ============================================================================
// HATKE E-BOOKS — OFFERS SHELF
// Bundle, coupon and free-sample offers, rendered in the Hatke paper style.
// ============================================================================

import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { getCartBooks, state } from '../services/store.js';
import { escapeHtml, showToast } from '../utils/dom.js';

const OFFERS = [
  {
    id: 'bundle',
    badge: 'BEST VALUE',
    title: 'Pick any 3, save 25%',
    copy: 'Mix coding zines, comics, Hindi editions and 30-day plans. The discount applies by itself in your bag.',
    meta: 'Auto-applied at 3 books',
    tone: 'marigold'
  },
  {
    id: 'hatke20',
    badge: 'COUPON',
    title: 'HATKE20 — 20% off',
    copy: 'Works on orders of ₹49 or more, on top of the bundle price. Type it in the bag before checkout.',
    code: 'HATKE20',
    meta: 'Orders ₹49+',
    tone: 'accent'
  },
  {
    id: 'chai10',
    badge: 'COUPON',
    title: 'CHAI10 — flat ₹10 off',
    copy: 'A chai-break sized discount on any order of ₹29 or more. Good for a single ₹29 zine.',
    code: 'CHAI10',
    meta: 'Orders ₹29+',
    tone: 'paper'
  },
  {
    id: 'sample',
    badge: 'ALWAYS FREE',
    title: 'Read a sample first',
    copy: 'Every title opens a free sample chapter in the browser reader. No signup, no card, no email.',
    meta: 'All titles',
    tone: 'paper'
  }
];

function copyCode(code) {
  const done = () => showToast(`Code ${code} copied`, 'success');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(code).then(done).catch(() => showToast(`Use code ${code}`, 'warn'));
  } else {
    showToast(`Use code ${code}`, 'warn');
  }
}

export function renderOffers({ onOpenCart } = {}) {
  const grid = document.getElementById('offersGrid');
  if (!grid) return;

  const cartBooks = getCartBooks();
  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);
  const cheapest = Math.min(...state.books.map((b) => Number(b.priceInr) || 0), 9);

  grid.innerHTML = OFFERS.map((offer) => {
    const extra =
      offer.id === 'bundle'
        ? `<div class="offer-progress"><span>${totals.bundleActive ? 'Bundle unlocked' : `${totals.booksNeededForBundle} more book${totals.booksNeededForBundle === 1 ? '' : 's'} needed`}</span><span class="mono">${formatInr(totals.bundleDiscountInr)} saved</span></div>`
        : offer.code
        ? `<button type="button" class="offer-code" data-copy-code="${escapeHtml(offer.code)}">${escapeHtml(offer.code)} <span aria-hidden="true">copy</span></button>`
        : `<span class="tag tag-marigold">From ${formatInr(cheapest)}</span>`;

    return `
      <article class="offer-card offer-${offer.tone}">
        <div class="offer-top">
          <span class="tag ${offer.tone === 'marigold' ? 'tag-marigold' : offer.tone === 'accent' ? 'tag-accent' : ''}">${escapeHtml(offer.badge)}</span>
          <span class="offer-meta mono">${escapeHtml(offer.meta)}</span>
        </div>
        <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
        <p class="offer-copy">${escapeHtml(offer.copy)}</p>
        <div class="offer-foot">
          ${extra}
          <button type="button" class="btn btn-sm ${offer.id === 'bundle' ? 'btn-primary' : ''}" data-offer-cta="${offer.id}">
            ${offer.id === 'bundle' ? 'Build my pack' : offer.id === 'sample' ? 'Open a sample' : 'Use in bag'}
          </button>
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', () => copyCode(btn.dataset.copyCode));
  });

  grid.querySelectorAll('[data-offer-cta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.offerCta;
      if (id === 'bundle') {
        document.getElementById('catalogSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (id === 'sample') {
        const book = state.books[0];
        if (book) window.location.href = `reader.html?book=${encodeURIComponent(book.id)}&mode=sample`;
        return;
      }
      if (cartBooks.length > 0 && onOpenCart) {
        onOpenCart();
        return;
      }
      showToast('Add a book to your bag first, then apply the code', 'warn');
      document.getElementById('catalogSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}
