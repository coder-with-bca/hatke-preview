// ============================================================================
// HATKE E-BOOKS — BOOK DETAIL MODAL & 3-STEP UPI CHECKOUT
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { buildUpiUri, renderQrSvg } from '../services/qr.js';
import {
  addToCart,
  clearCart,
  getActiveBooks,
  getBookById,
  getBookRatingStats,
  getCartBooks,
  readJson,
  state,
  STORAGE_KEYS,
  toggleWishlist,
  writeJson
} from '../services/store.js';
import { createOrder, markCustomerPaidLocal } from '../services/supabase-client.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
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
let onNavigateRoute = null;

export function setModalNavigator(fn) {
  onNavigateRoute = fn;
}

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

// ----------------------------------------------------------------------------
// 1. Book Detail View
// ----------------------------------------------------------------------------
export function openBookDetailModal(bookId) {
  const book = getBookById(bookId);
  const body = document.getElementById('bookDetailBody');
  const titleEl = document.getElementById('bookDetailModalTitle');
  if (!book || !body) return;

  if (titleEl) titleEl.textContent = book.title;
  const activeBooks = getActiveBooks();
  const siblings = book.editionGroup
    ? activeBooks.filter((b) => b.editionGroup === book.editionGroup && String(b.id) !== String(book.id))
    : [];
  const inCart = state.cartIds.some((id) => String(id) === String(book.id));
  const saved = state.wishlistIds.some((id) => String(id) === String(book.id));
  const bookReviews = (state.reviews || []).filter(
    (r) => String(r.bookId) === String(book.id) && r.isVisible !== false
  );
  const stats = getBookRatingStats(book.id);
  const isFree = Boolean(book.free) || Number(book.priceInr) <= 0;
  const discountPct =
    !isFree && Number(book.mrpInr) > Number(book.priceInr)
      ? Math.round(((book.mrpInr - book.priceInr) / book.mrpInr) * 100)
      : 0;

  // "Readers also picked" related shelf using the same category first
  const related = activeBooks
    .filter(
      (b) =>
        String(b.id) !== String(book.id) &&
        (!book.editionGroup || b.editionGroup !== book.editionGroup) &&
        b.category === book.category
    )
    .slice(0, 6);

  const subjects = book.subjects?.length ? book.subjects : book.tags || [];

  body.innerHTML = `
    <div class="book-detail-grid">
      <div style="border-radius:var(--r-md);overflow:hidden;border:1.5px solid var(--border-strong);box-shadow:var(--shadow-offset-sm);">
        ${renderBookCoverSvg(book)}
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tag-accent-soft">${escapeHtml(formatLanguageLabel(book.language))}</span>
          <span class="tag">${escapeHtml(formatCategoryLabel(book.category))}</span>
          <span class="tag">${book.pageCount || 32} Pages</span>
          <span class="tag tag-mint">★ ${stats.rating} (${stats.reviewCount})</span>
        </div>

        ${book.subtitle && book.subtitle !== book.description ? `<p style="font-size:15px;font-weight:700;">${escapeHtml(book.subtitle)}</p>` : ''}
        <p style="font-size:14px;color:var(--ink-muted);line-height:1.6;">${escapeHtml(book.description || book.subtitle)}</p>

        ${
          siblings.length > 0
            ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">Other edition:</span>
                ${siblings
                  .map(
                    (sib) => `<button type="button" class="btn btn-sm" data-switch-edition="${escapeHtml(sib.id)}">
                      ${escapeHtml(formatLanguageLabel(sib.language))} (${formatInr(sib.priceInr)})
                    </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        ${
          subjects.length > 0
            ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${subjects.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
              </div>`
            : ''
        }

        <div style="display:flex;align-items:baseline;gap:10px;margin-top:4px;flex-wrap:wrap;">
          <span class="price-now" style="font-size:24px;">${isFree ? 'Free' : formatInr(book.priceInr)}</span>
          ${!isFree && Number(book.mrpInr) > Number(book.priceInr) ? `<span class="price-mrp">${formatInr(book.mrpInr)}</span>` : ''}
          ${discountPct > 0 ? `<span class="tag tag-marigold">${discountPct}% OFF</span>` : ''}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="btn btn-primary" id="detailBuyNowBtn">
            ${isFree ? 'Get Free Book →' : 'Buy Now →'}
          </button>
          <button type="button" class="btn" id="detailAddCartBtn">
            ${inCart ? 'Go to Bag ✓' : 'Add to Bag'}
          </button>
          <a class="btn" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">
            Sample Chapter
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
            <div class="field-label" style="margin-bottom:8px;">Readers also picked in ${escapeHtml(formatCategoryLabel(book.category))}</div>
            <div class="related-row">
              ${related
                .map(
                  (rel) => `<button type="button" class="related-card" data-related="${escapeHtml(rel.id)}">
                    <div style="border-radius:6px;overflow:hidden;border:1px solid var(--border-strong);">${renderBookCoverSvg(rel)}</div>
                    <span class="related-title">${escapeHtml(rel.title)}</span>
                    <span class="related-price">${rel.free || Number(rel.priceInr) <= 0 ? 'Free' : formatInr(rel.priceInr)}</span>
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
            <h4 style="font-size:15px;margin-bottom:8px;">Reader Reviews (${bookReviews.length})</h4>
            ${bookReviews
              .map(
                (r) => `
              <div style="padding:10px 12px;border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg-elevated);margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
                  <span>${escapeHtml(r.reviewerName)}</span>
                  <span style="color:var(--accent);">${'★'.repeat(r.rating || 5)}</span>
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

  document.getElementById('detailBuyNowBtn')?.addEventListener('click', () => {
    openCheckoutModal({ books: [book], fromBag: false });
  });

  document.getElementById('detailAddCartBtn')?.addEventListener('click', () => {
    if (state.cartIds.some((id) => String(id) === String(book.id))) {
      closeAllOverlays();
      onNavigateRoute?.('bag');
      return;
    }
    addToCart(book.id);
    showToast(`Added "${book.title}" to bag`, 'success');
    openBookDetailModal(book.id);
  });

  document.getElementById('detailWishBtn')?.addEventListener('click', () => {
    const nowSaved = toggleWishlist(book.id);
    showToast(nowSaved ? 'Saved to Saved Books' : 'Removed from Saved Books');
    openBookDetailModal(book.id);
  });

  openOverlay('bookDetailOverlay');
}

// ----------------------------------------------------------------------------
// 2. 3-Step UPI Checkout Flow
// ----------------------------------------------------------------------------
function buildOrderHandoffText(order) {
  const itemNames = (order.items || []).map((i) => i.bookTitle).join(', ');
  return `Hi ${state.settings.brandName || 'Hatke E-books'}, I placed order ${order.purchaseCode} for: ${itemNames} (Total: ${formatInr(order.totalInr)}). Attached payment screenshot.`;
}

function buildHandoffLinks(order) {
  const msg = buildOrderHandoffText(order);
  const enc = encodeURIComponent(msg);
  const tgBase = state.settings.telegramLink || HATKE_CONFIG.telegramLink || 'https://t.me/hatkeebooks';
  const igBase = state.settings.instagramLink || HATKE_CONFIG.instagramLink || 'https://www.instagram.com/hatke_ebooks';
  const email = state.settings.supportEmail || HATKE_CONFIG.supportEmail || 'hatkeebooks@gmail.com';

  const tgUrl = `${tgBase}${tgBase.includes('?') ? '&' : '?'}text=${enc}`;
  const mailUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Payment Proof - Order ${order.purchaseCode}`)}&body=${enc}`;
  const igUrl = igBase;

  return { msg, tgUrl, mailUrl, igUrl };
}

export function openCheckoutModal({ books = null, existingOrder = null, fromBag = true } = {}) {
  const body = document.getElementById('checkoutModalBody');
  const titleEl = document.getElementById('checkoutModalTitle');
  if (!body) return;

  if (existingOrder) {
    if (titleEl) titleEl.textContent = 'Complete Payment';
    renderStep2Payment(body, { existingOrder });
    openOverlay('checkoutOverlay');
    return;
  }

  const checkoutBooks = Array.isArray(books) && books.length > 0 ? books : getCartBooks();
  if (checkoutBooks.length === 0) {
    showToast('Add at least one e-book to your bag first', 'warn');
    return;
  }

  const totals = calculateOrderTotals(checkoutBooks, fromBag ? state.couponCode : '', fromBag ? state.couponValidation : null);
  const savedCust = readJson(STORAGE_KEYS.customerDetails, { name: '', contact: '', note: '' });

  if (titleEl) titleEl.textContent = 'Checkout — Step 1 of 3';
  renderStep1Details(body, { checkoutBooks, totals, fromBag, savedCust });
  openOverlay('checkoutOverlay');
}

function renderStep1Details(body, ctx) {
  const titleEl = document.getElementById('checkoutModalTitle');
  if (titleEl) titleEl.textContent = 'Checkout — Step 1 of 3';

  body.innerHTML = `
    <div class="checkout-steps-bar">
      <span class="step-pill is-active">1. Your Details</span>
      <span class="step-pill">2. UPI Payment</span>
      <span class="step-pill">3. Order Created</span>
    </div>

    <div style="padding:12px 14px;border-radius:var(--r-md);border:1.5px solid var(--border-strong);background:var(--bg-elevated);">
      <div style="font-size:13px;font-weight:800;">Order Summary (${ctx.totals.itemCount} item${ctx.totals.itemCount > 1 ? 's' : ''})</div>
      <div style="font-size:12.5px;color:var(--ink-muted);margin-top:4px;">
        ${ctx.checkoutBooks.map((b) => escapeHtml(b.title)).join(' + ')}
      </div>
      <div style="margin-top:8px;font-family:var(--font-mono);font-size:18px;font-weight:800;">
        Payable: ${ctx.totals.totalInr <= 0 ? 'Free' : formatInr(ctx.totals.totalInr)}
      </div>
    </div>

    <form id="checkoutStep1Form" style="display:flex;flex-direction:column;gap:12px;">
      <div class="field-group">
        <label class="field-label" for="coName">Your Name *</label>
        <input id="coName" class="input-control" type="text" required placeholder="e.g. Aarav Sharma" value="${escapeHtml(ctx.savedCust.name || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="coContact">Phone / Email / Telegram *</label>
        <input id="coContact" class="input-control" type="text" required placeholder="10-digit WhatsApp, email, or @telegram" value="${escapeHtml(ctx.savedCust.contact || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="coNote">Optional Note</label>
        <input id="coNote" class="input-control" type="text" maxlength="200" placeholder="Any note for your order (optional)" value="${escapeHtml(ctx.savedCust.note || '')}" />
      </div>
      <p id="coStep1Error" style="font-size:12.5px;color:var(--danger);font-weight:700;" hidden></p>
      <button type="submit" class="btn btn-primary">Continue to Payment →</button>
    </form>
  `;

  document.getElementById('checkoutStep1Form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('coName')?.value.trim() || '';
    const contact = document.getElementById('coContact')?.value.trim() || '';
    const note = document.getElementById('coNote')?.value.trim() || '';
    const errEl = document.getElementById('coStep1Error');

    const digits = contact.replace(/\D/g, '');
    const validContact = contact.includes('@') || digits.length >= 10;
    if (!name || name.length < 2 || !validContact) {
      if (errEl) {
        errEl.textContent = 'Enter your name and a valid 10-digit phone number, email, or @telegram handle.';
        errEl.hidden = false;
      }
      return;
    }

    writeJson(STORAGE_KEYS.customerDetails, { name, contact, note });

    // Free-only orders complete straight to Step 3
    if (ctx.totals.totalInr <= 0) {
      const order = await createOrder({
        books: ctx.checkoutBooks,
        customerName: name,
        contact,
        note,
        couponCode: ctx.totals.couponCode,
        totals: ctx.totals
      });
      if (ctx.fromBag) clearCart();
      renderStep3Created(body, order);
      return;
    }

    renderStep2Payment(body, {
      ...ctx,
      customerName: name,
      contact,
      note,
      tempRef: `HTK-${Math.floor(1000 + Math.random() * 9000)}`
    });
  });
}

function renderStep2Payment(body, ctx) {
  const titleEl = document.getElementById('checkoutModalTitle');
  if (titleEl) titleEl.textContent = 'Checkout — Step 2 of 3';

  const existing = ctx.existingOrder || null;
  const amountInr = existing ? existing.totalInr : ctx.totals.totalInr;
  const itemsList = existing ? existing.items : ctx.checkoutBooks;
  const orderRef = existing ? existing.purchaseCode : ctx.tempRef;
  const upiId = state.settings.upiId || HATKE_CONFIG.upiId || 'hatkeebooks@upi';
  const payeeName = state.settings.brandName || HATKE_CONFIG.upiPayeeName || 'Hatke E-books';

  const upiUri = buildUpiUri({
    upiId,
    payeeName,
    amountInr,
    orderCode: orderRef
  });

  body.innerHTML = `
    <div class="checkout-steps-bar">
      <span class="step-pill">1. Your Details</span>
      <span class="step-pill is-active">2. UPI Payment</span>
      <span class="step-pill">3. Order Created</span>
    </div>

    <div style="padding:12px 14px;border-radius:var(--r-md);border:1.5px solid var(--border-strong);background:var(--bg-elevated);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div>
        <div style="font-size:12.5px;font-weight:800;">${itemsList.length} E-Book${itemsList.length > 1 ? 's' : ''}</div>
        <div style="font-size:12px;color:var(--ink-muted);">${itemsList.map((b) => escapeHtml(b.bookTitle || b.title)).join(', ')}</div>
      </div>
      <div class="mono" style="font-size:22px;font-weight:800;">${formatInr(amountInr)}</div>
    </div>

    <div class="qr-checkout-box">
      <div class="qr-frame">${renderQrSvg(upiUri, `UPI QR for ${formatInr(amountInr)}`)}</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:13.5px;font-weight:800;">Scan QR with any UPI App</div>
        <div style="font-size:12.5px;color:var(--ink-muted);">
          UPI ID: <code class="mono" style="font-weight:700;color:var(--ink);">${escapeHtml(upiId)}</code>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="coCopyUpiBtn">Copy UPI ID</button>
          <a class="btn btn-marigold btn-sm" id="coPayNowBtn" href="${escapeHtml(upiUri)}">Pay now →</a>
        </div>
        <p style="font-size:11.5px;color:var(--ink-muted);line-height:1.45;">
          Pay the exact amount <strong>${formatInr(amountInr)}</strong>, then tap <strong>I have paid</strong> below to generate your Order ID and unlock instructions.
        </p>
      </div>
    </div>

    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;">
      ${!existing ? `<button type="button" class="btn btn-sm btn-ghost" id="coBackStep1Btn">← Back</button>` : '<span></span>'}
      <button type="button" class="btn btn-primary" id="coConfirmPaidBtn">I have paid ✓</button>
    </div>
  `;

  document.getElementById('coCopyUpiBtn')?.addEventListener('click', () => {
    copyText(upiId, 'UPI ID copied!');
  });

  document.getElementById('coBackStep1Btn')?.addEventListener('click', () => {
    renderStep1Details(body, {
      ...ctx,
      savedCust: { name: ctx.customerName, contact: ctx.contact, note: ctx.note }
    });
  });

  document.getElementById('coConfirmPaidBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('coConfirmPaidBtn');
    if (btn) btn.disabled = true;
    try {
      let order = existing;
      if (!order) {
        order = await createOrder({
          books: ctx.checkoutBooks,
          customerName: ctx.customerName,
          contact: ctx.contact,
          note: ctx.note,
          couponCode: ctx.totals.couponCode,
          totals: ctx.totals
        });
        if (ctx.fromBag) clearCart();
      }
      markCustomerPaidLocal(order.purchaseCode);
      const updated = state.orders.find((o) => o.purchaseCode === order.purchaseCode) || order;
      showToast(`Order ${updated.purchaseCode} saved!`, 'success');
      renderStep3Created(body, updated);
    } catch (err) {
      showToast(err.message || 'Could not save order', 'warn');
      if (btn) btn.disabled = false;
    }
  });
}

function renderStep3Created(body, order) {
  const titleEl = document.getElementById('checkoutModalTitle');
  if (titleEl) titleEl.textContent = 'Checkout — Step 3 of 3';

  const unlocked = order.paymentStatus === 'paid' && order.approvalStatus === 'approved';
  const handoff = buildHandoffLinks(order);

  body.innerHTML = `
    <div class="checkout-steps-bar">
      <span class="step-pill">1. Your Details</span>
      <span class="step-pill">2. UPI Payment</span>
      <span class="step-pill is-active">3. Order Created</span>
    </div>

    <div style="padding:16px;border-radius:var(--r-lg);border:1.5px solid var(--border-strong);background:var(--bg-elevated);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <span class="tag ${unlocked ? 'tag-mint' : 'tag-marigold'}">${unlocked ? 'APPROVED & UNLOCKED' : 'ORDER SAVED • PENDING APPROVAL'}</span>
          <h3 class="mono" style="font-size:24px;margin-top:6px;">${escapeHtml(order.purchaseCode)}</h3>
        </div>
        <button type="button" class="btn btn-sm" id="coCopyOrderBtn">Copy Order ID</button>
      </div>

      <p style="font-size:13px;color:var(--ink-muted);margin-top:10px;line-height:1.5;">
        ${
          unlocked
            ? 'Your e-book is unlocked and ready inside My Library.'
            : 'Your order is saved to this browser. Send your payment proof below so we can approve it and unlock your books in My Library.'
        }
      </p>

      <div style="margin-top:10px;padding:10px;border-radius:var(--r-sm);border:1px dashed var(--border);background:var(--bg);font-size:12px;">
        <div><strong>Restore Token:</strong> <code class="mono" style="word-break:break-all;">${escapeHtml(order.accessToken)}</code></div>
        <button type="button" class="btn btn-sm btn-ghost" id="coCopyTokenBtn" style="margin-top:6px;">Copy Access Token</button>
      </div>
    </div>

    <div style="padding:14px;border-radius:var(--r-md);border:1.5px solid var(--border);background:var(--bg-elevated);">
      <div style="font-size:13px;font-weight:800;margin-bottom:6px;">Send Payment Proof (Prefilled Message)</div>
      <p style="font-size:12px;color:var(--ink-muted);margin-bottom:10px;background:var(--bg);padding:8px;border-radius:var(--r-sm);border:1px solid var(--border);">${escapeHtml(handoff.msg)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-primary btn-sm" href="${escapeHtml(handoff.tgUrl)}" target="_blank" rel="noopener">Telegram</a>
        <a class="btn btn-sm" href="${escapeHtml(handoff.mailUrl)}">Email</a>
        <a class="btn btn-sm" href="${escapeHtml(handoff.igUrl)}" target="_blank" rel="noopener">Instagram</a>
        <button type="button" class="btn btn-sm btn-ghost" id="coCopyHandoffBtn">Copy Message</button>
      </div>
    </div>

    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
      <button type="button" class="btn btn-marigold" id="coOpenLibraryBtn">Open My Library →</button>
    </div>
  `;

  document.getElementById('coCopyOrderBtn')?.addEventListener('click', () => {
    copyText(order.purchaseCode, `Copied ${order.purchaseCode}`);
  });
  document.getElementById('coCopyTokenBtn')?.addEventListener('click', () => {
    copyText(order.accessToken, 'Access token copied');
  });
  document.getElementById('coCopyHandoffBtn')?.addEventListener('click', () => {
    copyText(handoff.msg, 'Message copied for Instagram / Telegram!');
  });
  document.getElementById('coOpenLibraryBtn')?.addEventListener('click', () => {
    closeAllOverlays();
    onNavigateRoute?.('library');
  });
}
