// ============================================================================
// HATKE E-BOOKS — VERIFIED READER REVIEWS & SUBMISSION MODAL
// ============================================================================

import { state } from '../services/store.js';
import { submitReview } from '../services/supabase-client.js';
import { bindEscapeClose, escapeHtml, showToast } from '../utils/dom.js';

export function renderReviews() {
  const grid = document.getElementById('reviewsGrid');
  const countEl = document.getElementById('reviewsCountTag');
  if (!grid) return;

  const visibleReviews = (state.reviews || []).filter((r) => r.isVisible !== false);
  if (countEl) countEl.textContent = `${visibleReviews.length} Reader Notes`;

  if (visibleReviews.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1 / -1;"><p style="color:var(--ink-muted);">No reviews published yet.</p></div>`;
    return;
  }

  grid.innerHTML = visibleReviews
    .map(
      (rev) => `
      <article class="review-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="review-stars" aria-label="${rev.rating} out of 5 stars">${'★'.repeat(rev.rating || 5)}${'☆'.repeat(Math.max(0, 5 - (rev.rating || 5)))}</span>
          ${rev.isVerified ? '<span class="tag tag-mint">Verified Reader</span>' : '<span class="tag">Featured</span>'}
        </div>
        <p class="review-quote">“${escapeHtml(rev.comment)}”</p>
        <div class="review-author">
          <div>
            <strong>${escapeHtml(rev.reviewerName)}</strong>
            <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(rev.bookTitle || 'Hatke E-book')}</div>
          </div>
          <span class="mono" style="font-size:11px;color:var(--ink-muted);">${escapeHtml(rev.createdAt || '')}</span>
        </div>
      </article>
    `
    )
    .join('');
}

export function openReviewModal({ purchaseCode = '', bookId = '' } = {}) {
  const overlay = document.getElementById('reviewOverlay');
  const body = document.getElementById('reviewModalBody');
  if (!overlay || !body) return;

  const approvedOrders = state.orders.filter(
    (o) => o.paymentStatus === 'paid' && o.approvalStatus === 'approved'
  );

  const selectedOrder =
    approvedOrders.find((o) => o.purchaseCode === purchaseCode) || approvedOrders[0] || null;

  body.innerHTML =
    approvedOrders.length === 0
      ? `<div class="empty-state">
          <h3>Verified Buyers Only</h3>
          <p style="color:var(--ink-muted);margin-top:6px;">
            Only buyers with a paid &amp; approved order in My Library can submit a verified review.
            Complete a purchase first, then return here to share your feedback.
          </p>
        </div>`
      : `<form id="verifiedReviewForm" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field-group">
            <label class="field-label" for="revOrderSelect">Approved Order</label>
            <select id="revOrderSelect" class="input-control">
              ${approvedOrders
                .map(
                  (o) =>
                    `<option value="${escapeHtml(o.purchaseCode)}" ${
                      selectedOrder?.purchaseCode === o.purchaseCode ? 'selected' : ''
                    }>${escapeHtml(o.purchaseCode)} (${escapeHtml(o.customerName)})</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="revBookSelect">E-book Purchased</label>
            <select id="revBookSelect" class="input-control">
              ${(selectedOrder?.items || [])
                .map(
                  (it) =>
                    `<option value="${escapeHtml(it.bookId)}" ${
                      String(it.bookId) === String(bookId) ? 'selected' : ''
                    }>${escapeHtml(it.bookTitle)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div style="display:grid;grid-template-columns:1fr 130px;gap:10px;">
            <div class="field-group">
              <label class="field-label" for="revName">Your Display Name</label>
              <input id="revName" class="input-control" type="text" required value="${escapeHtml(selectedOrder?.customerName || '')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="revRating">Rating</label>
              <select id="revRating" class="input-control">
                <option value="5">5 ★</option>
                <option value="4">4 ★</option>
                <option value="3">3 ★</option>
                <option value="2">2 ★</option>
                <option value="1">1 ★</option>
              </select>
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="revComment">Your Honest Take</label>
            <textarea id="revComment" class="input-control" rows="3" required placeholder="What helped you most in this e-book?"></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Publish Verified Review</button>
        </form>`;

  overlay.hidden = false;
  let unbindEsc = () => {};
  const onBackdrop = (ev) => {
    if (ev.target === overlay) closeReview();
  };
  const closeReview = () => {
    overlay.hidden = true;
    unbindEsc();
    overlay.removeEventListener('click', onBackdrop);
  };
  unbindEsc = bindEscapeClose(closeReview);
  overlay.addEventListener('click', onBackdrop);
  document.getElementById('closeReviewModalBtn')?.addEventListener('click', closeReview, { once: true });

  document.getElementById('revOrderSelect')?.addEventListener('change', (e) => {
    const ord = approvedOrders.find((o) => o.purchaseCode === e.target.value);
    const bookSel = document.getElementById('revBookSelect');
    const nameIn = document.getElementById('revName');
    if (bookSel && ord) {
      bookSel.innerHTML = (ord.items || [])
        .map((it) => `<option value="${escapeHtml(it.bookId)}">${escapeHtml(it.bookTitle)}</option>`)
        .join('');
    }
    if (nameIn && ord) nameIn.value = ord.customerName || '';
  });

  document.getElementById('verifiedReviewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pCode = document.getElementById('revOrderSelect')?.value || '';
    const order = approvedOrders.find((o) => o.purchaseCode === pCode);
    const res = await submitReview({
      purchaseCode: pCode,
      accessToken: order?.accessToken || '',
      bookId: document.getElementById('revBookSelect')?.value || '',
      reviewerName: document.getElementById('revName')?.value.trim() || 'Student Reader',
      rating: Number(document.getElementById('revRating')?.value || 5),
      comment: document.getElementById('revComment')?.value.trim() || ''
    });

    if (!res?.ok) {
      showToast(res?.error || 'Review could not be submitted', 'warn');
      return;
    }
    closeReview();
    showToast('Verified review published!', 'success');
  });
}
