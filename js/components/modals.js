// ============================================================================
// HATKE E-BOOKS — MODALS & DRAWERS
// Book Detail, Cart Drawer, Wishlist Drawer, UPI Checkout Modal & My Library.
// ============================================================================

import { HATKE_CONFIG, isPlaceholderValue } from '../config.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { buildUpiUri, renderQrSvg } from '../services/qr.js';
import {
  addToCart,
  applyTheme,
  clearCart,
  getBookById,
  getCartBooks,
  getWishlistBooks,
  removeFromCart,
  state,
  toggleWishlist
} from '../services/store.js';
import {
  approveOrderInLocalSandbox,
  createOrder,
  refreshOrderStatus,
  validateCouponRemote
} from '../services/supabase-client.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { getPrefs, setPref, playTap } from '../services/prefs.js';
import { navigate } from '../services/router.js';
import {
  bindEscapeClose,
  copyText,
  escapeHtml,
  formatCategoryLabel,
  formatLanguageLabel,
  showToast
} from '../utils/dom.js';

let activeOverlayId = null;
let releaseEscape = null;

function openOverlay(overlayId) {
  closeAllOverlays();
  const el = document.getElementById(overlayId);
  if (!el) return;
  el.hidden = false;
  activeOverlayId = overlayId;
  releaseEscape = bindEscapeClose(closeAllOverlays);
}

export function closeAllOverlays() {
  if (activeOverlayId) {
    const el = document.getElementById(activeOverlayId);
    if (el) el.hidden = true;
    activeOverlayId = null;
  }
  const rev = document.getElementById('reviewOverlay');
  if (rev) rev.hidden = true;
  if (releaseEscape) {
    releaseEscape();
    releaseEscape = null;
  }
}

export function bindBackdropClicks() {
  document.querySelectorAll('.overlay-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closeAllOverlays();
    });
  });
  document.querySelectorAll('[data-close-overlay]').forEach((btn) => {
    btn.addEventListener('click', closeAllOverlays);
  });
}

// 1. Book Detail Modal
export function openBookDetailModal(bookId) {
  const book = getBookById(bookId);
  const body = document.getElementById('bookDetailBody');
  const titleEl = document.getElementById('bookDetailModalTitle');
  if (!book || !body) return;

  if (titleEl) titleEl.textContent = book.title;
  const siblings = book.editionGroup
    ? state.books.filter((b) => b.editionGroup === book.editionGroup && b.id !== book.id)
    : [];
  const inCart = state.cartIds.includes(book.id);
  const saved = state.wishlistIds.includes(book.id);
  const bookReviews = state.reviews.filter((r) => r.bookId === book.id);
  const related = state.books
    .filter((b) => b.id !== book.id && b.editionGroup !== book.editionGroup && (b.category === book.category || (b.tags || []).some((t) => (book.tags || []).includes(t))))
    .slice(0, 6);

  body.innerHTML = `
    <div class="book-detail-grid">
      <div style="border-radius:var(--r-md);overflow:hidden;border:1.5px solid var(--border-strong);box-shadow:var(--shadow-offset-sm);">
        ${renderBookCoverSvg(book)}
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tag-cobalt">${escapeHtml(formatLanguageLabel(book.language))}</span>
          <span class="tag">${escapeHtml(formatCategoryLabel(book.category))}</span>
          <span class="tag">${book.pageCount || 32} Pages</span>
        </div>
        <p style="font-size:15px;font-weight:700;">${escapeHtml(book.subtitle)}</p>
        <p style="font-size:14px;color:var(--ink-muted);">${escapeHtml(book.description)}</p>

        ${
          siblings.length > 0
            ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">Other edition:</span>
                ${siblings
                  .map(
                    (sib) => `<button type="button" class="btn btn-sm" data-switch-edition="${escapeHtml(sib.id)}">
                      Switch to ${escapeHtml(formatLanguageLabel(sib.language))}
                    </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${(book.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
        </div>

        <div style="display:flex;align-items:baseline;gap:10px;margin-top:4px;">
          <span class="price-now" style="font-size:24px;">${formatInr(book.priceInr)}</span>
          <span class="price-mrp">${formatInr(book.mrpInr)}</span>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="btn btn-primary" id="detailAddCartBtn">
            ${inCart ? 'Go to Bag ✓' : 'Add to Bag'}
          </button>
          <a class="btn" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
            Read Free Sample
          </a>
          <button type="button" class="btn btn-ghost" id="detailWishBtn">
            ${saved ? 'Saved ♥' : 'Save ♡'}
          </button>
        </div>
      </div>
    </div>

    ${
      related.length > 0
        ? `<div style="margin-top:10px;padding-top:12px;border-top:1px dashed var(--border);">
            <div class="field-label" style="margin-bottom:8px;">Readers also picked</div>
            <div class="related-row">
              ${related
                .map(
                  (rel) => `<button type="button" class="related-card" data-related="${escapeHtml(rel.id)}">
                    <div style="border-radius:6px;overflow:hidden;border:1px solid var(--border-strong);">${renderBookCoverSvg(rel)}</div>
                    <span class="related-title">${escapeHtml(rel.title)}</span>
                    <span class="related-price">${formatInr(rel.priceInr)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    ${
      bookReviews.length > 0
        ? `<div style="margin-top:8px;padding-top:14px;border-top:1px dashed var(--border);">
            <h4 style="font-size:15px;margin-bottom:8px;">Student Feedback (${bookReviews.length})</h4>
            ${bookReviews
              .map(
                (r) => `
              <div style="padding:10px 12px;border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg-elevated);margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
                  <span>${escapeHtml(r.reviewerName)}</span>
                  <span style="color:var(--accent);">${'★'.repeat(r.rating)}</span>
                </div>
                <p style="font-size:13px;color:var(--ink-muted);margin-top:4px;">${escapeHtml(r.comment)}</p>
              </div>`
              )
              .join('')}
          </div>`
        : ''
    }
  `;

  body.querySelectorAll('[data-switch-edition]').forEach((btn) => {
    btn.addEventListener('click', () => openBookDetailModal(btn.dataset.switchEdition));
  });

  body.querySelectorAll('[data-related]').forEach((btn) => {
    btn.addEventListener('click', () => openBookDetailModal(btn.dataset.related));
  });

  document.getElementById('detailAddCartBtn')?.addEventListener('click', () => {
    if (state.cartIds.includes(book.id)) {
      openCartDrawer();
      return;
    }
    addToCart(book.id);
    showToast(`Added "${book.title}" to bag`, 'success');
    openBookDetailModal(book.id);
  });

  document.getElementById('detailWishBtn')?.addEventListener('click', () => {
    const nowSaved = toggleWishlist(book.id);
    showToast(nowSaved ? 'Saved to Wishlist' : 'Removed from Wishlist');
    openBookDetailModal(book.id);
  });

  openOverlay('bookDetailOverlay');
}

// 2. Cart Drawer
export function openCartDrawer() {
  renderCartContents();
  navigate('bag');
}

export function renderCartContents() {
  const body = document.getElementById('bagPageBody');
  const foot = document.getElementById('bagPageFoot');
  if (!body || !foot) return;

  const cartBooks = getCartBooks();
  if (cartBooks.length === 0) {
    body.innerHTML = `
      <div class="empty-state">
        <h3>Your bag is empty</h3>
        <p style="color:var(--ink-muted);margin:8px 0 14px;">Pick 3 e-books to automatically trigger the 25% Hatke Bundle discount.</p>
        <button type="button" class="btn btn-primary" id="cartBrowseBtn">Browse E-books</button>
      </div>
    `;
    foot.innerHTML = '';
    document.getElementById('cartBrowseBtn')?.addEventListener('click', () => navigate('books'));
    return;
  }

  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);
  const suggestions = state.books.filter((b) => !state.cartIds.includes(b.id)).slice(0, 2);

  body.innerHTML = `
    ${
      totals.booksNeededForBundle > 0
        ? `<div style="padding:10px 12px;border-radius:var(--r-md);background:var(--marigold);color:#181412;border:1.5px solid var(--border-strong);font-size:13px;font-weight:700;">
            Add ${totals.booksNeededForBundle} more book${totals.booksNeededForBundle > 1 ? 's' : ''} to unlock 25% Pick-3 Bundle savings!
          </div>`
        : `<div style="padding:10px 12px;border-radius:var(--r-md);background:var(--mint-soft);color:var(--mint);border:1.5px solid var(--mint);font-size:13px;font-weight:700;">
            Pick-3 Bundle active! Saving ${formatInr(totals.bundleDiscountInr)} automatically.
          </div>`
    }

    <div style="display:flex;flex-direction:column;gap:10px;">
      ${cartBooks
        .map(
          (book) => `
        <div class="cart-item">
          <div class="cart-thumb">${renderBookCoverSvg(book)}</div>
          <div style="min-width:0;">
            <div style="font-weight:800;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(book.title)}</div>
            <div style="font-size:12px;color:var(--ink-muted);">${escapeHtml(formatLanguageLabel(book.language))} • ${formatInr(book.priceInr)}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-remove-cart="${escapeHtml(book.id)}" aria-label="Remove ${escapeHtml(book.title)}">✕</button>
        </div>`
        )
        .join('')}
    </div>

    <div style="padding-top:8px;border-top:1px dashed var(--border);">
      <label class="field-label" for="cartCouponInput">Coupon Code (Try HATKE20 or CHAI10)</label>
      <div style="display:flex;gap:8px;margin-top:5px;">
        <input id="cartCouponInput" class="input-control" type="text" placeholder="Enter coupon code" value="${escapeHtml(state.couponCode)}" />
        <button type="button" class="btn" id="applyCouponBtn">Apply</button>
      </div>
      ${
        totals.couponStatus?.reason
          ? `<p style="font-size:12px;color:var(--danger);margin-top:5px;">${escapeHtml(totals.couponStatus.reason)}</p>`
          : totals.couponCode
          ? `<p style="font-size:12px;color:var(--mint);margin-top:5px;font-weight:700;">Applied ${escapeHtml(totals.couponCode)} (-${formatInr(totals.couponDiscountInr)})</p>`
          : ''
      }
    </div>

    ${
      suggestions.length > 0 && totals.booksNeededForBundle > 0
        ? `<div style="padding-top:8px;border-top:1px dashed var(--border);">
            <div class="field-label" style="margin-bottom:6px;">Quick add to complete your pack</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${suggestions
                .map(
                  (s) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg-elevated);">
                  <span style="font-size:13px;font-weight:700;">${escapeHtml(s.title)} (${formatInr(s.priceInr)})</span>
                  <button type="button" class="btn btn-sm" data-quick-add="${escapeHtml(s.id)}">+ Add</button>
                </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }
  `;

  foot.innerHTML = `
    <div class="summary-row"><span>Subtotal (${totals.itemCount} books)</span><span class="mono">${formatInr(totals.subtotalInr)}</span></div>
    ${totals.bundleDiscountInr > 0 ? `<div class="summary-row" style="color:var(--mint);"><span>Pick-3 Bundle (${totals.bundlePercent}%)</span><span class="mono">-${formatInr(totals.bundleDiscountInr)}</span></div>` : ''}
    ${totals.couponDiscountInr > 0 ? `<div class="summary-row" style="color:var(--mint);"><span>Coupon (${escapeHtml(totals.couponCode)})</span><span class="mono">-${formatInr(totals.couponDiscountInr)}</span></div>` : ''}
    <div class="summary-row is-total"><span>Total Payable</span><span class="mono">${formatInr(totals.totalInr)}</span></div>
    <button type="button" class="btn btn-primary" id="proceedCheckoutBtn">Checkout via UPI QR →</button>
  `;

  body.querySelectorAll('[data-remove-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeFromCart(btn.dataset.removeCart);
      renderCartContents();
    });
  });

  body.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addToCart(btn.dataset.quickAdd);
      renderCartContents();
    });
  });

  document.getElementById('applyCouponBtn')?.addEventListener('click', async () => {
    const input = document.getElementById('cartCouponInput');
    const code = (input?.value || '').trim().toUpperCase();
    state.couponCode = code;
    if (!code) {
      state.couponValidation = null;
      renderCartContents();
      return;
    }
    const baseTotals = calculateOrderTotals(cartBooks, '', null);
    const afterBundle = Math.max(0, baseTotals.subtotalInr - baseTotals.bundleDiscountInr);
    state.couponValidation = await validateCouponRemote(code, afterBundle);
    renderCartContents();
  });

  document.getElementById('proceedCheckoutBtn')?.addEventListener('click', () => {
    openCheckoutModal();
  });
}

// 3. Wishlist Drawer
export function openWishlistDrawer() {
  renderWishlistPage();
  navigate('wishlist');
}

export function renderWishlistPage() {
  const body = document.getElementById('wishlistPageBody');
  if (!body) return;
  const saved = getWishlistBooks();

  if (saved.length === 0) {
    body.innerHTML = `
      <div class="empty-state">
        <h3>No saved books yet</h3>
        <p style="color:var(--ink-muted);margin-top:6px;">Tap the heart icon on any e-book to bookmark it here for later.</p>
      </div>
    `;
  } else {
    body.innerHTML = saved
      .map(
        (book) => `
      <div class="cart-item">
        <div class="cart-thumb">${renderBookCoverSvg(book)}</div>
        <div style="min-width:0;">
          <div style="font-weight:800;font-size:14px;">${escapeHtml(book.title)}</div>
          <div style="font-size:12px;color:var(--ink-muted);">${formatInr(book.priceInr)} • ${escapeHtml(formatLanguageLabel(book.language))}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-primary btn-sm" data-move-cart="${escapeHtml(book.id)}">Add</button>
          <button type="button" class="btn btn-ghost btn-sm" data-unwish="${escapeHtml(book.id)}">✕</button>
        </div>
      </div>`
      )
      .join('');

    body.querySelectorAll('[data-move-cart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        addToCart(btn.dataset.moveCart);
        showToast('Moved to bag', 'success');
      });
    });

    body.querySelectorAll('[data-unwish]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleWishlist(btn.dataset.unwish);
        renderWishlistPage();
      });
    });
  }

}

// 4. UPI QR Checkout Modal
export function openCheckoutModal(existingOrder = null) {
  const body = document.getElementById('checkoutModalBody');
  if (!body) return;

  if (existingOrder) {
    renderCheckoutPaymentStep(body, existingOrder);
    openOverlay('checkoutOverlay');
    return;
  }

  const cartBooks = getCartBooks();
  if (cartBooks.length === 0) {
    showToast('Add at least one e-book to checkout', 'warn');
    return;
  }

  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);

  body.innerHTML = `
    <div style="padding:12px 14px;border-radius:var(--r-md);border:1.5px solid var(--border-strong);background:var(--bg-elevated);">
      <div style="font-size:13px;font-weight:800;">Order Summary (${totals.itemCount} item${totals.itemCount > 1 ? 's' : ''})</div>
      <div style="font-size:12.5px;color:var(--ink-muted);margin-top:4px;">
        ${cartBooks.map((b) => escapeHtml(b.title)).join(' + ')}
      </div>
      <div style="margin-top:8px;font-family:var(--font-mono);font-size:18px;font-weight:800;">
        Payable: ${formatInr(totals.totalInr)}
      </div>
    </div>

    <form id="checkoutForm" style="display:flex;flex-direction:column;gap:12px;">
      <div class="field-group">
        <label class="field-label" for="coName">Your Name *</label>
        <input id="coName" class="input-control" type="text" required placeholder="e.g. Aarav Sharma" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="field-group">
          <label class="field-label" for="coWhatsapp">WhatsApp Number</label>
          <input id="coWhatsapp" class="input-control" type="tel" placeholder="10-digit number" />
        </div>
        <div class="field-group">
          <label class="field-label" for="coTelegram">Telegram Username</label>
          <input id="coTelegram" class="input-control" type="text" placeholder="@username" />
        </div>
      </div>
      <p style="font-size:12px;color:var(--ink-muted);">Provide at least WhatsApp OR Telegram so order updates & support reach you cleanly.</p>
      <p id="coError" style="font-size:12.5px;color:var(--danger);font-weight:700;" hidden></p>
      <button type="submit" class="btn btn-primary" id="coSubmitBtn">
        Generate Order & UPI QR →
      </button>
    </form>
  `;

  document.getElementById('checkoutForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = document.getElementById('coName')?.value.trim() || '';
    const whatsapp = document.getElementById('coWhatsapp')?.value.trim() || '';
    const telegram = document.getElementById('coTelegram')?.value.trim() || '';
    const errEl = document.getElementById('coError');

    if (!name || (!whatsapp && !telegram)) {
      if (errEl) {
        errEl.textContent = 'Please enter your name and at least one contact (WhatsApp or Telegram).';
        errEl.hidden = false;
      }
      return;
    }

    const submitBtn = document.getElementById('coSubmitBtn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const order = await createOrder({
        books: cartBooks,
        customerName: name,
        whatsapp,
        telegram,
        couponCode: totals.couponCode,
        totals
      });
      clearCart();
      renderCheckoutPaymentStep(body, order);
      showToast(`Order ${order.purchaseCode} created!`, 'success');
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'Could not create order.';
        errEl.hidden = false;
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  openOverlay('checkoutOverlay');
}

function renderCheckoutPaymentStep(container, order) {
  const upiId = state.settings.upiId || HATKE_CONFIG.upiId;
  const isUpiPlaceholder = isPlaceholderValue(upiId);
  const upiUri = buildUpiUri({
    upiId: isUpiPlaceholder ? 'demo-placeholder@upi' : upiId,
    payeeName: state.settings.upiPayeeName || 'Hatke E-books',
    amountInr: order.totalInr,
    orderCode: order.purchaseCode
  });

  const unlocked = order.paymentStatus === 'paid' && order.approvalStatus === 'approved';

  // Online payment is not live yet: show a clean "payments open soon" step instead of a dummy QR.
  if (isUpiPlaceholder) {
    container.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <span class="tag tag-marigold">PAYMENTS OPEN SOON</span>
          <h3 style="margin-top:6px;font-family:var(--font-mono);">${escapeHtml(order.purchaseCode)}</h3>
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px;color:var(--ink-muted);">Order total</div>
          <div class="mono" style="font-size:22px;font-weight:800;">${formatInr(order.totalInr)}</div>
        </div>
      </div>

      <div class="set-block" style="margin-top:4px;">
        <p style="font-size:13.5px;line-height:1.55;margin:0;">
          Your bag is saved. Online checkout is not live yet, so we are not taking money here.
          Send us this order ID and we will share a payment link and unlock the books in your library.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
          <a class="btn btn-primary btn-sm" href="https://t.me/hatkeebooks" target="_blank" rel="noopener">Message on Telegram</a>
          <a class="btn btn-sm" href="mailto:hatkeebooks@gmail.com?subject=Order%20${encodeURIComponent(order.purchaseCode)}">Email us</a>
          <a class="btn btn-sm" href="https://www.instagram.com/hatke_ebooks" target="_blank" rel="noopener">Instagram</a>
        </div>
        <p class="set-hint">Order ID ${escapeHtml(order.purchaseCode)} is saved in this browser, so it appears in My Library.</p>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px;">
        <button type="button" class="btn btn-sm" id="goToLibraryBtn">Open My Library</button>
      </div>
    `;
    document.getElementById('goToLibraryBtn')?.addEventListener('click', () => {
      closeAllOverlays();
      openLibraryModal();
    });
    return;
  }

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div>
        <span class="tag ${unlocked ? 'tag-mint' : 'tag-marigold'}">
          ${unlocked ? 'PAID & UNLOCKED' : 'PENDING PAYMENT VERIFICATION'}
        </span>
        <h3 style="margin-top:6px;font-family:var(--font-mono);">${escapeHtml(order.purchaseCode)}</h3>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px;color:var(--ink-muted);">Amount</div>
        <div class="mono" style="font-size:22px;font-weight:800;">${formatInr(order.totalInr)}</div>
      </div>
    </div>

    ${
      isUpiPlaceholder
        ? `<div style="padding:10px 12px;border-radius:var(--r-md);border:1.5px dashed var(--border-strong);background:var(--bg-tint);font-size:12.5px;">
            <strong>[PLACEHOLDER UPI ID]</strong>: Using a demo UPI string for QR preview until you add your real UPI ID in <code>js/config.js</code> or Admin Settings.
          </div>`
        : ''
    }

    <div class="qr-checkout-box">
      <div class="qr-frame">${renderQrSvg(upiUri, `UPI QR for ${order.purchaseCode}`)}</div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        <div style="font-size:13px;font-weight:700;">Scan with GPay, PhonePe, Paytm or BHIM</div>
        <div style="font-size:12.5px;color:var(--ink-muted);">
          UPI ID: <code class="mono">${escapeHtml(upiId)}</code>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="btn btn-primary btn-sm" href="${escapeHtml(upiUri)}">Pay via UPI App</a>
          <button type="button" class="btn btn-sm" id="copyUpiBtn">Copy UPI ID</button>
        </div>
        <div style="font-size:11.5px;color:var(--ink-muted);">
          Access Token saved to this browser automatically. Keep Order ID <code>${escapeHtml(order.purchaseCode)}</code> handy.
        </div>
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:8px;">
      <button type="button" class="btn btn-sm" id="refreshOrderBtn">Check Approval Status</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${
          state.mode === 'preview' && !unlocked
            ? `<button type="button" class="btn btn-marigold btn-sm" id="simApproveBtn">
                Demo: Simulate Admin Approval
              </button>`
            : ''
        }
        <button type="button" class="btn btn-cobalt btn-sm" id="goToLibraryBtn">Open My Library →</button>
      </div>
    </div>
  `;

  document.getElementById('copyUpiBtn')?.addEventListener('click', () => {
    copyText(upiId, 'UPI ID copied!');
  });

  document.getElementById('refreshOrderBtn')?.addEventListener('click', async () => {
    const fresh = await refreshOrderStatus(order.purchaseCode, order.accessToken);
    if (fresh) renderCheckoutPaymentStep(container, fresh);
    showToast(fresh?.approvalStatus === 'approved' ? 'Order unlocked!' : 'Still pending admin approval');
  });

  document.getElementById('simApproveBtn')?.addEventListener('click', () => {
    approveOrderInLocalSandbox(order.purchaseCode);
    const fresh = state.orders.find((o) => o.purchaseCode === order.purchaseCode);
    if (fresh) renderCheckoutPaymentStep(container, fresh);
    showToast('Simulated admin approval — unlocked in My Library!', 'success');
  });

  document.getElementById('goToLibraryBtn')?.addEventListener('click', () => {
    openLibraryModal();
  });
}

// 5. My Library Modal
export function openLibraryModal() {
  renderLibraryPage();
  navigate('library');
}

export function renderLibraryPage() {
  const body = document.getElementById('libraryPageBody');
  if (!body) return;

  body.innerHTML = `
    <div style="padding:12px 14px;border-radius:var(--r-md);border:1px solid var(--border);background:var(--bg-elevated);">
      <div style="font-size:13px;font-weight:800;margin-bottom:8px;">Restore Purchase on Another Device</div>
      <form id="restoreOrderForm" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;">
        <input id="restoreCodeInput" class="input-control" type="text" placeholder="Order ID (HTK-...)" required />
        <input id="restoreTokenInput" class="input-control" type="text" placeholder="Access Token" required />
        <button type="submit" class="btn btn-sm">Restore</button>
      </form>
    </div>

    <div id="libraryOrdersList" style="display:flex;flex-direction:column;gap:12px;">
      ${
        state.orders.length === 0
          ? `<div class="empty-state">
              <h3>Your library shelf is empty</h3>
              <p style="color:var(--ink-muted);margin-top:6px;">Purchases saved in this browser appear here automatically. Once approved, read online or download PDFs anytime.</p>
            </div>`
          : state.orders
              .map((order) => {
                const unlocked = order.paymentStatus === 'paid' && order.approvalStatus === 'approved';
                return `
                  <div class="library-order-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                      <div>
                        <span class="mono" style="font-weight:800;">${escapeHtml(order.purchaseCode)}</span>
                        <span style="font-size:12px;color:var(--ink-muted);margin-left:8px;">${formatInr(order.totalInr)}</span>
                      </div>
                      <span class="tag ${unlocked ? 'tag-mint' : order.approvalStatus === 'rejected' ? 'tag-accent' : 'tag-marigold'}">
                        ${unlocked ? 'UNLOCKED' : order.approvalStatus.toUpperCase()}
                      </span>
                    </div>

                    ${(order.items || [])
                      .map(
                        (it) => `
                      <div class="library-book-row">
                        <div>
                          <div style="font-weight:700;font-size:14px;">${escapeHtml(it.bookTitle)}</div>
                          <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(formatLanguageLabel(it.language))}</div>
                        </div>
                        ${
                          unlocked
                            ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                                <a class="btn btn-primary btn-sm" href="reader.html?book=${encodeURIComponent(it.bookId)}&mode=full&order=${encodeURIComponent(order.purchaseCode)}">Read Now</a>
                                <button type="button" class="btn btn-sm" data-open-review="${escapeHtml(order.purchaseCode)}" data-review-book="${escapeHtml(it.bookId)}">Review</button>
                              </div>`
                            : `<button type="button" class="btn btn-sm" data-view-qr="${escapeHtml(order.purchaseCode)}">View UPI QR</button>`
                        }
                      </div>`
                      )
                      .join('')}
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  document.getElementById('restoreOrderForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('restoreCodeInput')?.value.trim() || '';
    const token = document.getElementById('restoreTokenInput')?.value.trim() || '';
    const restored = await refreshOrderStatus(code, token);
    if (!restored) {
      showToast('Order ID & token did not match', 'warn');
      return;
    }
    showToast(`Restored ${restored.purchaseCode}`, 'success');
    openLibraryModal();
  });

  body.querySelectorAll('[data-view-qr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = state.orders.find((o) => o.purchaseCode === btn.dataset.viewQr);
      if (order) openCheckoutModal(order);
    });
  });

  body.querySelectorAll('[data-open-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const event = new CustomEvent('hatke:open-review', {
        detail: { purchaseCode: btn.dataset.openReview, bookId: btn.dataset.reviewBook }
      });
      window.dispatchEvent(event);
    });
  });

}

// 6. Quick Settings Modal (opened from bottom taskbar)
export function openSettingsModal() {
  renderSettingsPage();
  navigate('settings');
}

export function renderSettingsPage() {
  const body = document.getElementById('settingsPageBody');
  if (!body) return;

  const prefs = getPrefs();
  const isPaper = state.theme === 'paper';
  const accents = [
    { id: 'vermilion', label: 'Vermilion', hex: '#E23B1D' },
    { id: 'marigold', label: 'Marigold', hex: '#FFD13B' },
    { id: 'ink', label: 'Ink', hex: '#181412' }
  ];

  body.innerHTML = `
    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Reading theme</span>
        <span class="set-block-value">${isPaper ? 'Zine Paper' : 'Hostel Ink'}</span>
      </div>
      <div class="seg-row">
        <button type="button" class="seg-btn ${isPaper ? 'is-on' : ''}" id="setThemePaperBtn">Paper</button>
        <button type="button" class="seg-btn ${!isPaper ? 'is-on' : ''}" id="setThemeInkBtn">Ink</button>
      </div>
      <p class="set-hint">Paper is the cream zine look; Ink is the late-night hostel study look.</p>
    </div>

    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Accent colour</span>
        <span class="set-block-value">${accents.find((a) => a.id === prefs.accent)?.label || 'Vermilion'}</span>
      </div>
      <div class="swatch-row">
        ${accents
          .map(
            (a) => `<button type="button" class="swatch ${prefs.accent === a.id ? 'is-on' : ''}" data-accent-set="${a.id}">
              <i style="background:${a.hex};"></i>${a.label}
            </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Text size</span>
        <span class="set-block-value" id="setFontScaleLabel">${prefs.fontScale}%</span>
      </div>
      <input class="set-range" id="setFontScaleRange" type="range" min="90" max="120" step="10" value="${prefs.fontScale}" aria-label="Text size" />
      <p class="set-hint">Applies to book cards, panels and the reader.</p>
    </div>

    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Motion</span>
        <span class="set-block-value">${prefs.motion === 'on' ? 'On' : 'Reduced'}</span>
      </div>
      <div class="seg-row">
        <button type="button" class="seg-btn ${prefs.motion === 'on' ? 'is-on' : ''}" data-motion-set="on">Animations on</button>
        <button type="button" class="seg-btn ${prefs.motion === 'off' ? 'is-on' : ''}" data-motion-set="off">Reduced motion</button>
      </div>
    </div>

    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Sound</span>
        <span class="set-block-value">${prefs.sound === 'on' ? 'On' : 'Off'}</span>
      </div>
      <div class="seg-row">
        <button type="button" class="seg-btn ${prefs.sound === 'on' ? 'is-on' : ''}" data-sound-set="on">Paper taps on</button>
        <button type="button" class="seg-btn ${prefs.sound === 'off' ? 'is-on' : ''}" data-sound-set="off">Muted</button>
      </div>
      <p class="set-hint">A soft tap on buttons, only when you turn it on.</p>
    </div>

    <div class="set-block">
      <div class="set-block-head">
        <span class="set-block-title">Your shelf</span>
        <span class="set-block-value">${state.wishlistIds.length} saved / ${state.orders.length} orders</span>
      </div>
      <div class="seg-row">
        <button type="button" class="seg-btn" id="setOpenWishBtn">Saved books</button>
        <button type="button" class="seg-btn" id="setOpenLibBtn">My Library</button>
        <button type="button" class="seg-btn" id="setOpenBotBtn">Ask</button>
      </div>
      <p class="set-hint">Support: hatkeebooks@gmail.com / Telegram @hatkeebooks / Instagram @hatke_ebooks</p>
    </div>
  `;

  document.getElementById('setThemePaperBtn')?.addEventListener('click', () => {
    applyTheme('paper');
    openSettingsModal();
  });
  document.getElementById('setThemeInkBtn')?.addEventListener('click', () => {
    applyTheme('ink');
    openSettingsModal();
  });
  body.querySelectorAll('[data-accent-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPref('accent', btn.dataset.accentSet);
      openSettingsModal();
    });
  });
  body.querySelectorAll('[data-motion-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPref('motion', btn.dataset.motionSet);
      openSettingsModal();
    });
  });
  body.querySelectorAll('[data-sound-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPref('sound', btn.dataset.soundSet);
      if (btn.dataset.soundSet === 'on') playTap('success');
      openSettingsModal();
    });
  });
  const range = document.getElementById('setFontScaleRange');
  range?.addEventListener('input', () => {
    const label = document.getElementById('setFontScaleLabel');
    if (label) label.textContent = `${range.value}%`;
    setPref('fontScale', Number(range.value));
  });

  document.getElementById('setOpenWishBtn')?.addEventListener('click', openWishlistDrawer);
  document.getElementById('setOpenLibBtn')?.addEventListener('click', openLibraryModal);
  document.getElementById('setOpenBotBtn')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('hatke:open-bot'));
  });
}
