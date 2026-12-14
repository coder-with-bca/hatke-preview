// ============================================================================
// HATKE E-BOOKS — FULL-PAGE MY LIBRARY (READ ONLINE, DOWNLOAD PDF, RESTORE)
// ============================================================================

import { formatInr } from '../services/pricing.js';
import {
  formatIstDateTime,
  getActiveBooks,
  getBookById,
  getReadingProgress,
  state
} from '../services/store.js';
import { refreshOrderStatus } from '../services/supabase-client.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { escapeHtml, formatLanguageLabel, showToast } from '../utils/dom.js';

let libraryTab = 'all';

function triggerBookDownload(book, item) {
  const url = item.fileLink || book?.fileLink || item.externalFallbackUrl || '';
  if (url && /^https?:\/\//i.test(url)) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  // Generate a crisp offline HTML/printable reader edition when no external PDF URL is attached
  const title = item.bookTitle || book?.title || 'Hatke E-book';
  const pages = book?.samplePages || [
    { heading: title, body: [book?.description || 'Unlocked edition in your Hatke Library.'] }
  ];
  const docHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;padding:0 20px;color:#181412;background:#FAF6EE;line-height:1.65;}
h1{border-bottom:2px solid #181412;padding-bottom:10px;}article{background:#FFFDF9;border:1.5px solid #181412;border-radius:12px;padding:22px;margin:18px 0;}
pre{background:#181412;color:#FAF6EE;padding:14px;border-radius:8px;overflow:auto;}</style></head>
<body><h1>${escapeHtml(title)}</h1><p><strong>Hatke E-books</strong> · Full Unlocked Edition</p>
${pages
  .map(
    (p, i) => `<article><h2>${i + 1}. ${escapeHtml(p.heading)}</h2>${(p.body || [])
      .map((para) => `<p>${escapeHtml(para)}</p>`)
      .join('')}${p.callout ? `<p><strong>Note:</strong> ${escapeHtml(p.callout)}</p>` : ''}${
      p.code ? `<pre><code>${escapeHtml(p.code)}</code></pre>` : ''
    }</article>`
  )
  .join('')}</body></html>`;

  const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = `${(book?.slug || item.bookId || 'hatke-ebook').replace(/[^a-z0-9-_]/gi, '-')}.html`;
  a.click();
  URL.revokeObjectURL(dlUrl);
  showToast(`Downloaded "${title}"`, 'success');
}

export function renderLibraryPage({ onOpenPayment, onOpenReview, onBrowseBooks, onBuyNow } = {}) {
  const host = document.getElementById('libraryPageContainer');
  if (!host) return;

  const ordersToShow =
    libraryTab === 'purchased'
      ? state.orders.filter((o) => o.paymentStatus === 'paid' && o.approvalStatus === 'approved')
      : state.orders;

  const sampleRows = getActiveBooks()
    .map((book) => ({ book, progress: getReadingProgress(book.id) }))
    .filter((row) => row.progress && Number(row.progress.pct) > 0);

  const tabsHtml = `
    <div class="library-tabs" role="tablist" aria-label="Library filter">
      ${[
        { id: 'all', label: 'All' },
        { id: 'purchased', label: 'Purchased' },
        { id: 'samples', label: 'Samples' }
      ]
        .map(
          (t) =>
            `<button type="button" class="filter-pill ${libraryTab === t.id ? 'is-active' : ''}" data-lib-tab="${t.id}">${t.label}</button>`
        )
        .join('')}
    </div>`;

  const samplesHtml =
    sampleRows.length === 0
      ? `<div class="empty-state">
          <h3>No samples read yet</h3>
          <p style="color:var(--ink-muted);margin:8px auto 16px;max-width:46ch;">Open any book's Sample to read free chapters here; your place is saved.</p>
          <button type="button" class="btn btn-primary" id="libBrowseSamplesBtn">Browse Books →</button>
        </div>`
      : `<div class="saved-grid">
          ${sampleRows
            .map(
              ({ book, progress }) => `
            <article class="bag-item-card">
              <div class="bag-item-cover">${renderBookCoverSvg(book)}</div>
              <div style="min-width:0;flex:1;">
                <h3 style="font-size:16px;font-weight:800;">${escapeHtml(book.title)}</h3>
                <div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">
                  Sample · Read ${progress.pct}% (p.${progress.page}/${progress.total})
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                  <a class="btn btn-primary btn-sm" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Continue sample</a>
                  <button type="button" class="btn btn-sm" data-sample-buy="${escapeHtml(book.id)}">Buy Now</button>
                </div>
              </div>
            </article>`
            )
            .join('')}
        </div>`;

  host.innerHTML = `
    ${tabsHtml}

    <div class="library-restore-card">
      <div>
        <h3 style="font-size:16px;">Restore Purchase on Another Device</h3>
        <p style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">
          Enter your Order ID (e.g. HTK-1234) and Access Token to unlock your purchased books on this browser.
        </p>
      </div>
      <form id="libraryRestoreForm" class="library-restore-form">
        <input id="restoreCodeInput" class="input-control mono" type="text" placeholder="Order ID (HTK-XXXX)" required />
        <input id="restoreTokenInput" class="input-control mono" type="text" placeholder="Access Token" required />
        <button type="submit" class="btn btn-primary btn-sm">Restore</button>
      </form>
      <p id="restoreStatusMsg" style="font-size:12.5px;font-weight:700;margin-top:6px;" hidden></p>
    </div>

    <div style="margin-top:18px;display:flex;flex-direction:column;gap:14px;">
      ${libraryTab === 'samples' ? samplesHtml : `
      ${
        ordersToShow.length === 0
          ? `<div class="empty-state">
              <h3>Your library is empty</h3>
              <p style="color:var(--ink-muted);margin:8px auto 16px;max-width:50ch;">
                Purchases made in this browser appear automatically after checkout and unlock as soon as payment is approved.
              </p>
              <button type="button" class="btn btn-primary" id="libBrowseBtn">Browse Books →</button>
            </div>`
          : ordersToShow
              .map((order) => {
                const unlocked = order.paymentStatus === 'paid' && order.approvalStatus === 'approved';
                const statusLabel =
                  order.approvalStatus === 'rejected'
                    ? 'REJECTED'
                    : order.deliveryStatus === 'delivered'
                    ? 'DELIVERED'
                    : unlocked
                    ? 'PAID & APPROVED'
                    : 'PENDING APPROVAL';
                const statusClass =
                  unlocked ? 'tag-mint' : order.approvalStatus === 'rejected' ? 'tag-accent' : 'tag-marigold';

                return `
                  <article class="library-order-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                      <div>
                        <span class="mono" style="font-weight:800;font-size:15px;">${escapeHtml(order.purchaseCode)}</span>
                        <span class="mono" style="font-size:12px;color:var(--ink-muted);margin-left:8px;">${formatInr(order.totalInr)}</span>
                        <div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">
                          Ordered ${escapeHtml(formatIstDateTime(order.createdAt))}
                        </div>
                      </div>
                      <span class="tag ${statusClass}">${statusLabel}</span>
                    </div>

                    ${(order.items || [])
                      .map((it) => {
                        const book = getBookById(it.bookId);
                        const progress = getReadingProgress(it.bookId);
                        return `
                          <div class="library-book-row">
                            <div style="display:flex;align-items:center;gap:12px;min-width:200px;flex:1;">
                              <div class="cart-thumb">${renderBookCoverSvg(book || { title: it.bookTitle, priceInr: it.unitPriceInr })}</div>
                              <div>
                                <div style="font-weight:800;font-size:14.5px;">${escapeHtml(it.bookTitle)}</div>
                                <div style="font-size:12px;color:var(--ink-muted);">
                                  ${escapeHtml(formatLanguageLabel(it.language))}
                                  ${progress ? ` · <span class="mono">Read ${progress.pct}% (p.${progress.page}/${progress.total})</span>` : ''}
                                </div>
                              </div>
                            </div>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                              ${
                                unlocked
                                  ? `<a class="btn btn-primary btn-sm" href="reader.html?book=${encodeURIComponent(it.bookId)}&mode=full&order=${encodeURIComponent(order.purchaseCode)}">Read online</a>
                                     <button type="button" class="btn btn-sm" data-download-book="${escapeHtml(it.bookId)}" data-download-order="${escapeHtml(order.purchaseCode)}">Download PDF</button>
                                     <button type="button" class="btn btn-sm btn-ghost" data-lib-review="${escapeHtml(order.purchaseCode)}" data-lib-book="${escapeHtml(it.bookId)}">Review</button>`
                                  : order.approvalStatus !== 'rejected'
                                  ? `<button type="button" class="btn btn-sm" data-view-payment="${escapeHtml(order.purchaseCode)}">View UPI QR</button>`
                                  : `<span style="font-size:12px;color:var(--danger);font-weight:700;">Contact support for assistance</span>`
                              }
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </article>
                `;
              })
              .join('')
      }`}
    </div>
  `;

  document.getElementById('libBrowseBtn')?.addEventListener('click', () => onBrowseBooks?.());
  document.getElementById('libBrowseSamplesBtn')?.addEventListener('click', () => onBrowseBooks?.());

  host.querySelectorAll('[data-lib-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libraryTab = btn.dataset.libTab;
      renderLibraryPage({ onOpenPayment, onOpenReview, onBrowseBooks, onBuyNow });
    });
  });

  host.querySelectorAll('[data-sample-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const book = getActiveBooks().find((b) => String(b.id) === String(btn.dataset.sampleBuy));
      if (book) onBuyNow?.(book);
    });
  });

  document.getElementById('libraryRestoreForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('restoreCodeInput')?.value.trim() || '';
    const token = document.getElementById('restoreTokenInput')?.value.trim() || '';
    const msgEl = document.getElementById('restoreStatusMsg');
    const restored = await refreshOrderStatus(code, token);
    if (!restored) {
      if (msgEl) {
        msgEl.textContent = 'No matching order found for that Order ID and Access Token.';
        msgEl.style.color = 'var(--danger)';
        msgEl.hidden = false;
      }
      showToast('Order ID & token did not match', 'warn');
      return;
    }
    showToast(`Restored ${restored.purchaseCode}`, 'success');
    renderLibraryPage({ onOpenPayment, onOpenReview, onBrowseBooks, onBuyNow });
  });

  host.querySelectorAll('[data-download-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bookId = btn.dataset.downloadBook;
      const orderCode = btn.dataset.downloadOrder;
      const order = state.orders.find((o) => o.purchaseCode === orderCode);
      const item = order?.items?.find((it) => String(it.bookId) === String(bookId));
      const book = getBookById(bookId);
      if (order && order.paymentStatus === 'paid' && order.approvalStatus === 'approved' && item) {
        triggerBookDownload(book, item);
      }
    });
  });

  host.querySelectorAll('[data-view-payment]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = state.orders.find((o) => o.purchaseCode === btn.dataset.viewPayment);
      if (order) onOpenPayment?.({ existingOrder: order });
    });
  });

  host.querySelectorAll('[data-lib-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenReview?.({ purchaseCode: btn.dataset.libReview, bookId: btn.dataset.libBook });
    });
  });
}
