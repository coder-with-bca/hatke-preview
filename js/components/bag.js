// ============================================================================
// HATKE E-BOOKS — FULL-PAGE BAG & SAVED BOOKS
// ============================================================================

import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import {
  addToCart,
  getActiveBooks,
  getCartBooks,
  getWishlistBooks,
  removeFromCart,
  restoreCartIds,
  state,
  toggleWishlist
} from '../services/store.js';
import { validateCouponRemote } from '../services/supabase-client.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel, showToast } from '../utils/dom.js';

let lastRemovedSnapshot = null;
let undoTimer = null;

function showBagUndoBar(bookTitle) {
  let bar = document.getElementById('bagUndoBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'bagUndoBar';
    bar.className = 'bag-undo-toast';
    bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
  }
  bar.innerHTML = `
    <span>Removed "${escapeHtml(bookTitle)}"</span>
    <button type="button" class="btn btn-sm btn-marigold" id="bagUndoBtn">Undo</button>
  `;
  bar.hidden = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    bar.hidden = true;
    lastRemovedSnapshot = null;
  }, 6000);

  document.getElementById('bagUndoBtn')?.addEventListener('click', () => {
    if (lastRemovedSnapshot) {
      restoreCartIds(lastRemovedSnapshot);
      lastRemovedSnapshot = null;
    }
    bar.hidden = true;
    clearTimeout(undoTimer);
  });
}

export function renderBagPage({ onBrowseBooks, onOpenCheckout, onOpenDetail } = {}) {
  const host = document.getElementById('bagPageContainer');
  if (!host) return;

  const cartBooks = getCartBooks();

  if (cartBooks.length === 0) {
    host.innerHTML = `
      <div class="empty-state">
        <h3>Your bag is empty</h3>
        <p style="color:var(--ink-muted);margin:8px 0 16px;">
          Pick any 3 e-books to automatically unlock the 25% Pick-3 Bundle discount.
        </p>
        <button type="button" class="btn btn-primary" id="emptyBagBrowseBtn">Browse Books →</button>
      </div>
    `;
    document.getElementById('emptyBagBrowseBtn')?.addEventListener('click', () => onBrowseBooks?.());
    return;
  }

  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);
  const suggestions = getActiveBooks()
    .filter((b) => !state.cartIds.some((id) => String(id) === String(b.id)))
    .slice(0, 3);

  host.innerHTML = `
    <div class="bag-layout">
      <div class="bag-main-col">
        ${
          totals.booksNeededForBundle > 0
            ? `<div class="bag-bundle-callout is-pending">
                <strong>Pick-3 Bundle:</strong> Add <strong>${totals.booksNeededForBundle} more</strong> book${totals.booksNeededForBundle > 1 ? 's' : ''} to unlock 25% off automatically!
              </div>`
            : `<div class="bag-bundle-callout is-unlocked">
                <strong>Pick-3 Bundle unlocked!</strong> You're saving ${formatInr(totals.bundleDiscountInr)} automatically.
              </div>`
        }

        <div class="bag-items-list">
          ${cartBooks
            .map(
              (book) => `
            <article class="bag-item-card">
              <button type="button" class="bag-item-cover" data-bag-detail="${escapeHtml(book.id)}" aria-label="View ${escapeHtml(book.title)}">
                ${renderBookCoverSvg(book)}
              </button>
              <div style="min-width:0;flex:1;">
                <h3 style="font-size:16px;font-weight:800;">${escapeHtml(book.title)}</h3>
                <div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">
                  ${escapeHtml(formatLanguageLabel(book.language))} · ${book.pageCount || 32} pages
                </div>
                <div class="mono" style="font-size:15px;font-weight:800;margin-top:6px;">
                  ${book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr)}
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-ghost" data-remove-bag="${escapeHtml(book.id)}" aria-label="Remove ${escapeHtml(book.title)}">Remove ✕</button>
            </article>`
            )
            .join('')}
        </div>

        ${
          suggestions.length > 0
            ? `<div class="bag-quick-add">
                <div class="field-label" style="margin-bottom:8px;">${
                  totals.booksNeededForBundle > 0 ? 'Quick add to complete your 3-book bundle' : 'You may also like'
                }</div>
                <div class="bag-suggest-grid">
                  ${suggestions
                    .map(
                      (s) => `
                    <div class="bag-suggest-card">
                      <div>
                        <div style="font-weight:800;font-size:13px;">${escapeHtml(s.title)}</div>
                        <div class="mono" style="font-size:12px;color:var(--ink-muted);">${s.free || Number(s.priceInr) <= 0 ? 'Free' : formatInr(s.priceInr)}</div>
                      </div>
                      <button type="button" class="btn btn-sm" data-quick-add="${escapeHtml(s.id)}">+ Add</button>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>

      <aside class="bag-summary-sticky" aria-label="Order summary">
        <div class="bag-summary-card">
          <h3 style="font-size:18px;margin-bottom:12px;">Order Summary</h3>

          <div class="bag-coupon-box">
            <label class="field-label" for="bagCouponInput">Coupon Code</label>
            <div style="display:flex;gap:8px;margin-top:6px;">
              <input id="bagCouponInput" class="input-control mono" type="text" placeholder="Enter code (e.g. HATKE20)" value="${escapeHtml(state.couponCode)}" style="text-transform:uppercase;" />
              <button type="button" class="btn btn-sm" id="bagApplyCouponBtn">Apply</button>
              ${state.couponCode ? `<button type="button" class="btn btn-sm btn-ghost" id="bagRemoveCouponBtn">Remove</button>` : ''}
            </div>
            ${
              totals.couponStatus?.reason
                ? `<p style="font-size:12px;color:var(--danger);font-weight:700;margin-top:6px;">${escapeHtml(totals.couponStatus.reason)}</p>`
                : totals.couponCode
                ? `<p style="font-size:12px;color:var(--mint);font-weight:700;margin-top:6px;">Applied ${escapeHtml(totals.couponCode)} (-${formatInr(totals.couponDiscountInr)})</p>`
                : ''
            }
          </div>

          <div class="bag-summary-lines">
            <div class="summary-row"><span>Subtotal (${totals.itemCount} books)</span><span class="mono">${formatInr(totals.subtotalInr)}</span></div>
            ${
              totals.bundleDiscountInr > 0
                ? `<div class="summary-row" style="color:var(--mint);font-weight:700;"><span>Pick-3 Bundle (${totals.bundlePercent}%)</span><span class="mono">-${formatInr(totals.bundleDiscountInr)}</span></div>`
                : ''
            }
            ${
              totals.couponDiscountInr > 0
                ? `<div class="summary-row" style="color:var(--mint);font-weight:700;"><span>Coupon (${escapeHtml(totals.couponCode)})</span><span class="mono">-${formatInr(totals.couponDiscountInr)}</span></div>`
                : ''
            }
            <div class="summary-row is-total"><span>Total Payable</span><span class="mono">${formatInr(totals.totalInr)}</span></div>
          </div>

          <button type="button" class="btn btn-primary" id="bagProceedCheckoutBtn" style="width:100%;">Proceed to Checkout →</button>
          <button type="button" class="btn btn-ghost btn-sm" id="bagContinueBtn" style="width:100%;">Continue browsing</button>
        </div>
      </aside>
    </div>
  `;

  host.querySelectorAll('[data-bag-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail?.(btn.dataset.bagDetail));
  });

  host.querySelectorAll('[data-remove-bag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.removeBag;
      const book = cartBooks.find((b) => String(b.id) === String(id));
      lastRemovedSnapshot = [...state.cartIds];
      removeFromCart(id);
      if (book) showBagUndoBar(book.title);
    });
  });

  host.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addToCart(btn.dataset.quickAdd);
      showToast('Added to bag', 'success');
    });
  });

  document.getElementById('bagApplyCouponBtn')?.addEventListener('click', async () => {
    const input = document.getElementById('bagCouponInput');
    const code = (input?.value || '').trim().toUpperCase();
    state.couponCode = code;
    if (!code) {
      state.couponValidation = null;
      renderBagPage({ onBrowseBooks, onOpenCheckout, onOpenDetail });
      return;
    }
    const baseTotals = calculateOrderTotals(cartBooks, '', null);
    const afterBundle = Math.max(0, baseTotals.subtotalInr - baseTotals.bundleDiscountInr);
    state.couponValidation = await validateCouponRemote(code, afterBundle);
    renderBagPage({ onBrowseBooks, onOpenCheckout, onOpenDetail });
  });

  document.getElementById('bagRemoveCouponBtn')?.addEventListener('click', () => {
    state.couponCode = '';
    state.couponValidation = null;
    renderBagPage({ onBrowseBooks, onOpenCheckout, onOpenDetail });
  });

  document.getElementById('bagProceedCheckoutBtn')?.addEventListener('click', () => {
    onOpenCheckout?.({ books: cartBooks, fromBag: true });
  });

  document.getElementById('bagContinueBtn')?.addEventListener('click', () => onBrowseBooks?.());
}

export function renderSavedPage({ onBrowseBooks, onOpenDetail } = {}) {
  const host = document.getElementById('savedPageContainer');
  if (!host) return;

  const saved = getWishlistBooks();
  if (saved.length === 0) {
    host.innerHTML = `
      <div class="empty-state">
        <h3>No saved books yet</h3>
        <p style="color:var(--ink-muted);margin:8px 0 16px;">Tap the heart icon on any e-book to bookmark it here for later.</p>
        <button type="button" class="btn btn-primary" id="emptySavedBrowseBtn">Browse Books →</button>
      </div>
    `;
    document.getElementById('emptySavedBrowseBtn')?.addEventListener('click', () => onBrowseBooks?.());
    return;
  }

  host.innerHTML = `
    <div class="saved-grid">
      ${saved
        .map((book) => {
          const inCart = state.cartIds.some((id) => String(id) === String(book.id));
          return `
            <article class="bag-item-card">
              <button type="button" class="bag-item-cover" data-saved-detail="${escapeHtml(book.id)}" aria-label="View ${escapeHtml(book.title)}">
                ${renderBookCoverSvg(book)}
              </button>
              <div style="min-width:0;flex:1;">
                <h3 style="font-size:16px;font-weight:800;">${escapeHtml(book.title)}</h3>
                <div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">
                  ${formatInr(book.priceInr)} · ${escapeHtml(formatLanguageLabel(book.language))}
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                  <button type="button" class="btn btn-primary btn-sm" data-move-bag="${escapeHtml(book.id)}">${inCart ? 'In Bag ✓' : 'Move to Bag'}</button>
                  <button type="button" class="btn btn-sm" data-saved-detail="${escapeHtml(book.id)}">Details</button>
                  <button type="button" class="btn btn-sm btn-ghost" data-remove-saved="${escapeHtml(book.id)}">Remove</button>
                </div>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  host.querySelectorAll('[data-saved-detail]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDetail?.(btn.dataset.savedDetail));
  });
  host.querySelectorAll('[data-move-bag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addToCart(btn.dataset.moveBag);
      showToast('Added to Bag', 'success');
    });
  });
  host.querySelectorAll('[data-remove-saved]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleWishlist(btn.dataset.removeSaved);
    });
  });
}
