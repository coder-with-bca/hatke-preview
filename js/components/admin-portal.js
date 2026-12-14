// ============================================================================
// HATKE E-BOOKS — FULL ADMIN PORTAL (IN-APP OVERLAY + STANDALONE ADMIN PAGE)
// Implements all Crazy E-Book Admin features in Hatke's design system.
// ============================================================================

import { HATKE_CONFIG, isSupabaseConfigured } from '../config.js';
import { formatInr } from '../services/pricing.js';
import {
  exportStoreSnapshot,
  formatIstDateTime,
  getVisitStats,
  importStoreSnapshot,
  notify,
  saveAllReviews,
  saveCoupons,
  saveSandboxBooks,
  saveSiteSettings,
  state
} from '../services/store.js';
import {
  adminSignIn,
  clearAdminSession,
  deleteOrderInLocalSandbox,
  getSavedAdminSession,
  updateOrderStatusLocal
} from '../services/supabase-client.js';
import { renderBookCoverSvg } from '../utils/cover-art.js';
import { bindEscapeClose, copyText, escapeHtml, formatCategoryLabel, showToast } from '../utils/dom.js';

let activeAdminTab = 'books';
let orderFilter = 'all';
let orderSearch = '';
let bookSearch = '';
let editingBookId = null;
let editingReviewId = null;
let editingCouponId = null;
let releaseAdminEscape = null;
let hostElement = null;

function isAuthenticated() {
  return Boolean(state.adminSession || getSavedAdminSession());
}

function mapLangToCode(langStr) {
  const s = String(langStr || '').toLowerCase().trim();
  if (s === 'hi' || s === 'hindi') return 'hi';
  if (s === 'bilingual' || s === 'hi + en' || s === 'hinglish' || (s.includes('hi') && s.includes('en'))) return 'bilingual';
  return 'en';
}

function confirmActionDialog({ title, message, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'overlay-backdrop';
    wrap.style.zIndex = '220';
    wrap.setAttribute('role', 'alertdialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = `
      <div class="modal-panel" style="max-width:420px;">
        <div class="panel-head">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="btn btn-sm btn-ghost" data-dlg-cancel aria-label="Close">✕</button>
        </div>
        <div class="panel-body">
          <p style="font-size:14px;color:var(--ink-muted);line-height:1.55;">${escapeHtml(message)}</p>
          <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">
            <button type="button" class="btn btn-sm" data-dlg-cancel>Cancel</button>
            <button type="button" class="btn btn-primary btn-sm" data-dlg-ok>${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;
    const close = (val) => {
      wrap.remove();
      resolve(val);
    };
    wrap.querySelectorAll('[data-dlg-cancel]').forEach((b) => b.addEventListener('click', () => close(false)));
    wrap.querySelector('[data-dlg-ok]')?.addEventListener('click', () => close(true));
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close(false);
    });
    document.body.appendChild(wrap);
    wrap.querySelector('[data-dlg-cancel]')?.focus();
  });
}

function renderLoginScreen(container, { onClose } = {}) {
  container.innerHTML = `
    <div class="admin-auth-card">
      <div class="admin-auth-badge">HTK</div>
      <h3 style="font-size:22px;margin-top:12px;">Admin Login</h3>
      <p style="font-size:13.5px;color:var(--ink-muted);margin:6px 0 18px;">
        Sign in with the owner account authorized for ${escapeHtml(state.settings.brandName || 'Hatke E-books')}.
      </p>
      <form id="adminPortalLoginForm" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field-group">
          <label class="field-label" for="adminPortalEmail">Owner Email</label>
          <input id="adminPortalEmail" class="input-control" type="email" autocomplete="username" required placeholder="hatkeebooks@gmail.com" />
        </div>
        <div class="field-group">
          <label class="field-label" for="adminPortalPassword">Password</label>
          <input id="adminPortalPassword" class="input-control" type="password" autocomplete="current-password" required placeholder="Enter password" />
        </div>
        <p id="adminPortalLoginError" class="admin-error-text" hidden></p>
        <button type="submit" class="btn btn-primary">Sign In →</button>
      </form>
      <p style="font-size:11.5px;color:var(--ink-muted);margin-top:14px;">
        ${isSupabaseConfigured() ? 'Connected to Supabase Auth.' : `Owner account: ${escapeHtml(HATKE_CONFIG.adminEmail)}`}
      </p>
    </div>
  `;

  document.getElementById('adminPortalLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('adminPortalEmail')?.value.trim() || '';
    const password = document.getElementById('adminPortalPassword')?.value || '';
    const errEl = document.getElementById('adminPortalLoginError');
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
    try {
      await adminSignIn(email, password);
      showToast('Signed in to Admin Portal', 'success');
      renderAdminShell(container, { onClose });
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'Sign-in failed. Check your email and password.';
        errEl.hidden = false;
      }
    }
  });
}

function renderBooksTab(panel) {
  const q = bookSearch.trim().toLowerCase();
  const shown = state.books.filter(
    (b) =>
      !q ||
      [b.title, b.category, b.bookCode, b.tag, ...(b.subjects || [])]
        .join(' ')
        .toLowerCase()
        .includes(q)
  );

  const editBook = editingBookId ? state.books.find((b) => String(b.id) === String(editingBookId)) : null;

  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Library Manager</div>
        <h3 style="font-size:21px;">Add or edit books</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Update title, cover, category, pricing, rating, sample and private delivery URL.</p>
      </div>
      <button type="button" class="btn btn-marigold btn-sm" id="adminNewBookBtn">+ New Book</button>
    </div>

    <div style="margin:14px 0;">
      <input id="adminBookSearch" class="input-control" type="search" placeholder="Search books by title, category, or book ID..." value="${escapeHtml(bookSearch)}" />
    </div>

    <div class="admin-books-split">
      <div class="admin-table-wrap admin-card-box">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Book</th>
              <th>Price</th>
              <th>Rating</th>
              <th>Showcase</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              shown.length === 0
                ? `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--ink-muted);">No books match this search.</td></tr>`
                : shown
                    .map((b) => {
                      const isShowcased = Boolean(b.isFeatured) || String(state.settings.featuredBookId) === String(b.id);
                      return `
                        <tr>
                          <td>
                            <div style="display:flex;align-items:center;gap:10px;min-width:210px;">
                              <div class="admin-thumb">${renderBookCoverSvg(b)}</div>
                              <div style="min-width:0;">
                                <div style="font-weight:800;">${escapeHtml(b.title)}</div>
                                <div style="font-size:12px;color:var(--ink-muted);">${escapeHtml(formatCategoryLabel(b.category))} · <span class="mono">${escapeHtml(b.bookCode || b.id)}</span></div>
                                <div style="margin-top:3px;display:flex;gap:4px;flex-wrap:wrap;">
                                  <span class="tag">${b.free ? 'FREE' : escapeHtml(b.tag || 'Book')}</span>
                                  <span class="tag ${b.status === 'inactive' ? 'tag-accent' : 'tag-mint'}">${b.status === 'inactive' ? 'UNAVAILABLE' : 'ACTIVE'}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td class="mono" style="white-space:nowrap;">
                            <strong>${b.free || Number(b.priceInr) <= 0 ? 'Free' : formatInr(b.priceInr)}</strong>
                            ${Number(b.mrpInr) > Number(b.priceInr) ? `<div style="font-size:11px;color:var(--ink-subtle);text-decoration:line-through;">${formatInr(b.mrpInr)}</div>` : ''}
                          </td>
                          <td class="mono" style="white-space:nowrap;">★ ${Number(b.rating || 5).toFixed(1)}</td>
                          <td style="white-space:nowrap;">
                            <button type="button" class="btn btn-sm ${isShowcased ? 'btn-marigold' : ''}" data-toggle-showcase="${escapeHtml(b.id)}">
                              ${isShowcased ? 'Showcased ★' : 'Showcase'}
                            </button>
                          </td>
                          <td style="white-space:nowrap;">
                            <div style="display:flex;gap:6px;">
                              <button type="button" class="btn btn-sm" data-edit-book="${escapeHtml(b.id)}">Edit</button>
                              <button type="button" class="btn btn-sm btn-ghost" data-del-book="${escapeHtml(b.id)}">Delete</button>
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div class="admin-card-box">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <h4 style="font-size:16px;">${editBook ? 'Edit Book' : 'New Book'}</h4>
          ${editBook ? `<button type="button" class="btn btn-sm btn-ghost" id="adminCancelBookEdit">Cancel</button>` : ''}
        </div>

        <form id="adminBookForm" style="display:flex;flex-direction:column;gap:10px;">
          <input type="hidden" id="bfId" value="${escapeHtml(editBook?.id || '')}" />
          <div class="field-group">
            <label class="field-label" for="bfCode">Unique Book ID *</label>
            <input id="bfCode" class="input-control mono" required pattern="[A-Za-z0-9_\\-]{3,40}" placeholder="HTKPY001" value="${escapeHtml(editBook?.bookCode || '')}" style="text-transform:uppercase;" />
          </div>
          <div class="field-group">
            <label class="field-label" for="bfTitle">Title *</label>
            <input id="bfTitle" class="input-control" required placeholder="Book title" value="${escapeHtml(editBook?.title || '')}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field-group">
              <label class="field-label" for="bfCategory">Category *</label>
              <input id="bfCategory" class="input-control" list="hatkeCatDatalist" required placeholder="coding / plans / comics / growth" value="${escapeHtml(editBook?.category || '')}" />
              <datalist id="hatkeCatDatalist">
                <option value="coding">Coding & Tech</option>
                <option value="plans">30-Day Plans</option>
                <option value="comics">Indie Comics</option>
                <option value="growth">Focus & Mind</option>
              </datalist>
            </div>
            <div class="field-group">
              <label class="field-label" for="bfTag">Tag</label>
              <input id="bfTag" class="input-control" placeholder="New / Best Seller" value="${escapeHtml(editBook?.tag || '')}" />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
            <div class="field-group">
              <label class="field-label" for="bfEdGroup">Edition group</label>
              <input id="bfEdGroup" class="input-control" placeholder="optional" value="${escapeHtml(editBook?.editionGroup || '')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="bfEdLang">Edition language</label>
              <input id="bfEdLang" class="input-control" placeholder="English / Hindi" value="${escapeHtml(editBook?.editionLang || (editBook?.language === 'hi' ? 'Hindi' : editBook?.language === 'bilingual' ? 'HI + EN' : 'English'))}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="bfEdTitle">Shared card title</label>
              <input id="bfEdTitle" class="input-control" placeholder="shared title" value="${escapeHtml(editBook?.editionTitle || '')}" />
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="bfSubjects">Subjects (comma separated)</label>
            <input id="bfSubjects" class="input-control" placeholder="Python, DSA, Placements" value="${escapeHtml((editBook?.subjects || editBook?.tags || []).join(', '))}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="bfSummary">Summary *</label>
            <textarea id="bfSummary" class="input-control" rows="3" required placeholder="Book summary">${escapeHtml(editBook?.description || editBook?.subtitle || '')}</textarea>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
            <div class="field-group">
              <label class="field-label" for="bfMrp">MRP (₹) *</label>
              <input id="bfMrp" class="input-control" type="number" min="0" step="1" required value="${editBook?.mrpInr ?? 79}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="bfPrice">Selling price (₹) *</label>
              <input id="bfPrice" class="input-control" type="number" min="0" step="1" required value="${editBook?.priceInr ?? 29}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="bfRating">Rating (0–5)</label>
              <input id="bfRating" class="input-control" type="number" min="0" max="5" step="0.1" required value="${editBook?.rating ?? 5}" />
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="bfCoverUrl">Cover image URL</label>
            <input id="bfCoverUrl" class="input-control" type="url" placeholder="https://..." value="${escapeHtml(editBook?.coverUrl || '')}" />
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field-group">
              <label class="field-label" for="bfCoverBg">Cover background colour</label>
              <input id="bfCoverBg" class="input-control" placeholder="#FFF1D6" value="${escapeHtml(editBook?.coverBg || editBook?.palette?.bg || '#FFF1D6')}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="bfCoverLabel">Cover label</label>
              <input id="bfCoverLabel" class="input-control" placeholder="HATKE" value="${escapeHtml(editBook?.coverLabel || '')}" />
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="bfSampleUrl">Sample URL</label>
            <input id="bfSampleUrl" class="input-control" type="url" placeholder="https://.../sample.pdf" value="${escapeHtml(editBook?.sampleUrl || '')}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="bfFileLink">Private book delivery URL</label>
            <input id="bfFileLink" class="input-control" type="url" placeholder="https://.../full-book.pdf" value="${escapeHtml(editBook?.fileLink || '')}" />
          </div>

          <label class="admin-check-row">
            <input id="bfAvailable" type="checkbox" ${editBook?.status !== 'inactive' ? 'checked' : ''} />
            <span>Available for purchase</span>
          </label>
          <label class="admin-check-row">
            <input id="bfFree" type="checkbox" ${editBook?.free ? 'checked' : ''} />
            <span>This is a free book</span>
          </label>

          <button type="submit" class="btn btn-primary" style="width:100%;">Save Book</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('adminBookSearch')?.addEventListener('input', (e) => {
    bookSearch = e.target.value || '';
    renderBooksTab(panel);
  });

  document.getElementById('adminNewBookBtn')?.addEventListener('click', () => {
    editingBookId = null;
    renderBooksTab(panel);
    document.getElementById('bfCode')?.focus();
  });

  document.getElementById('adminCancelBookEdit')?.addEventListener('click', () => {
    editingBookId = null;
    renderBooksTab(panel);
  });

  panel.querySelectorAll('[data-edit-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingBookId = btn.dataset.editBook;
      renderBooksTab(panel);
      document.getElementById('bfTitle')?.focus();
    });
  });

  panel.querySelectorAll('[data-toggle-showcase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleShowcase;
      const next = state.books.map((b) =>
        String(b.id) === String(id) ? { ...b, isFeatured: !b.isFeatured } : b
      );
      if (String(state.settings.featuredBookId) === String(id)) {
        saveSiteSettings({ featuredBookId: '' });
      }
      saveSandboxBooks(next);
      showToast('Showcase updated', 'success');
      renderBooksTab(panel);
    });
  });

  panel.querySelectorAll('[data-del-book]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.delBook;
      const book = state.books.find((b) => String(b.id) === String(id));
      if (!book) return;
      const ok = await confirmActionDialog({
        title: 'Delete this book?',
        message: `"${book.title}" will be removed from catalogue, collections, offers and bag.`
      });
      if (!ok) return;
      const nextBooks = state.books.filter((b) => String(b.id) !== String(id));
      if (String(state.settings.featuredBookId) === String(id)) {
        saveSiteSettings({ featuredBookId: nextBooks[0]?.id || '' });
      }
      saveSandboxBooks(nextBooks);
      if (String(editingBookId) === String(id)) editingBookId = null;
      showToast(`Deleted "${book.title}"`, 'success');
      renderBooksTab(panel);
    });
  });

  document.getElementById('adminBookForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const existing = editingBookId ? state.books.find((b) => String(b.id) === String(editingBookId)) : null;
    const bookCode = document.getElementById('bfCode')?.value.trim().toUpperCase() || '';
    const title = document.getElementById('bfTitle')?.value.trim() || '';
    const category = document.getElementById('bfCategory')?.value.trim() || 'coding';
    const tag = document.getElementById('bfTag')?.value.trim() || '';
    const editionGroup = document.getElementById('bfEdGroup')?.value.trim() || '';
    const editionLang = document.getElementById('bfEdLang')?.value.trim() || 'English';
    const editionTitle = document.getElementById('bfEdTitle')?.value.trim() || '';
    const subjectsRaw = document.getElementById('bfSubjects')?.value || '';
    const subjects = subjectsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    const summary = document.getElementById('bfSummary')?.value.trim() || '';
    const isFree = Boolean(document.getElementById('bfFree')?.checked);
    const mrpInr = isFree ? 0 : Math.max(0, Number(document.getElementById('bfMrp')?.value) || 0);
    const priceInr = isFree ? 0 : Math.max(0, Number(document.getElementById('bfPrice')?.value) || 0);
    const rating = Math.min(5, Math.max(0, Number(document.getElementById('bfRating')?.value) || 5));
    const coverUrl = document.getElementById('bfCoverUrl')?.value.trim() || '';
    const coverBg = document.getElementById('bfCoverBg')?.value.trim() || '#FFF1D6';
    const coverLabel = document.getElementById('bfCoverLabel')?.value.trim() || 'HATKE';
    const sampleUrl = document.getElementById('bfSampleUrl')?.value.trim() || '';
    const fileLink = document.getElementById('bfFileLink')?.value.trim() || '';
    const available = Boolean(document.getElementById('bfAvailable')?.checked);

    if (!title || !bookCode) return;
    if (
      state.books.some(
        (b) => String(b.bookCode || '').toUpperCase() === bookCode && String(b.id) !== String(editingBookId)
      )
    ) {
      showToast('Book ID already exists. Choose a unique ID.', 'warn');
      return;
    }

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `book-${Date.now()}`;
    const record = {
      ...(existing || {}),
      id: existing?.id || `htk-${bookCode.toLowerCase()}`,
      bookCode,
      slug: existing?.slug || slug,
      title,
      subtitle: existing?.subtitle && existing.description !== summary ? existing.subtitle : summary.slice(0, 120),
      description: summary,
      category,
      tag: isFree ? tag || 'Free' : tag,
      language: mapLangToCode(editionLang),
      editionLang,
      editionGroup,
      editionTitle,
      subjects,
      tags: subjects.length ? subjects : tag ? [tag] : ['New'],
      mrpInr,
      priceInr,
      rating,
      reviewCount: existing?.reviewCount ?? 0,
      pageCount: existing?.pageCount || 36,
      coverUrl,
      coverBg,
      coverLabel,
      sampleUrl,
      fileLink,
      status: available ? 'active' : 'inactive',
      free: isFree,
      isFeatured: existing?.isFeatured ?? false,
      createdAt: existing?.createdAt || new Date().toISOString(),
      palette: { bg: /^#/.test(coverBg) ? coverBg : '#FFF1D6', primary: '#E23B1D', secondary: '#FFD13B', ink: '#181412' },
      samplePages: existing?.samplePages || [{ heading: `${title} — Sample Chapter`, body: [summary] }]
    };

    const next = existing
      ? state.books.map((b) => (String(b.id) === String(existing.id) ? record : b))
      : [record, ...state.books];

    saveSandboxBooks(next);
    editingBookId = null;
    showToast(existing ? 'Book updated!' : 'Book added!', 'success');
    renderBooksTab(panel);
  });
}

function getOrderFilterBucket(order) {
  if (order.paymentStatus === 'rejected' || order.approvalStatus === 'rejected') return 'rejected';
  if (order.deliveryStatus === 'delivered') return 'delivered';
  if (order.paymentStatus === 'paid' || order.approvalStatus === 'approved') return 'paid';
  return 'pending';
}

function renderOrdersTab(panel) {
  const q = orderSearch.trim().toLowerCase();
  const filtered = state.orders.filter((o) => {
    const bucket = getOrderFilterBucket(o);
    if (orderFilter !== 'all' && bucket !== orderFilter) return false;
    if (q) {
      const hay = [
        o.purchaseCode,
        o.customerName,
        o.contact,
        o.whatsapp,
        o.telegram,
        o.email,
        ...(o.items || []).map((i) => i.bookTitle)
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Order Management</div>
        <h3 style="font-size:21px;">Orders</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Mark Paid &amp; Approved to unlock books in the customer's My Library.</p>
      </div>
      <div class="pill-group">
        ${[
          { id: 'all', label: 'All' },
          { id: 'pending', label: 'Pending' },
          { id: 'paid', label: 'Paid' },
          { id: 'delivered', label: 'Delivered' },
          { id: 'rejected', label: 'Rejected' }
        ]
          .map(
            (f) => `<button type="button" class="filter-pill ${orderFilter === f.id ? 'is-active' : ''}" data-order-filter="${f.id}">${f.label}</button>`
          )
          .join('')}
      </div>
    </div>

    <div style="margin:14px 0;">
      <input id="adminOrderSearch" class="input-control" type="search" placeholder="Search orders by order ID, name, contact, or book..." value="${escapeHtml(orderSearch)}" />
    </div>

    ${
      filtered.length === 0
        ? `<div class="empty-state"><h3>No ${orderFilter === 'all' ? '' : orderFilter} orders</h3><p style="color:var(--ink-muted);margin-top:6px;">Orders placed from the storefront appear here immediately.</p></div>`
        : `<div style="display:flex;flex-direction:column;gap:12px;">
            ${filtered
              .map((o) => {
                const bucket = getOrderFilterBucket(o);
                const tagCls =
                  bucket === 'delivered' || bucket === 'paid'
                    ? 'tag-mint'
                    : bucket === 'rejected'
                    ? 'tag-accent'
                    : 'tag-marigold';
                const contact = o.contact || o.whatsapp || o.telegram || o.email || 'No contact';
                return `
                  <article class="admin-card-box">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                      <div>
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                          <span class="mono" style="font-weight:800;font-size:15px;">${escapeHtml(o.purchaseCode)}</span>
                          <span class="tag ${tagCls}">${escapeHtml(bucket.toUpperCase())}</span>
                          ${o.customerConfirmedPayment && bucket === 'pending' ? '<span class="tag">Buyer tapped I have paid</span>' : ''}
                        </div>
                        <div style="margin-top:4px;font-weight:700;">${escapeHtml(o.customerName)} <span style="font-weight:500;color:var(--ink-muted);">· ${escapeHtml(contact)}</span></div>
                        <div style="font-size:12.5px;color:var(--ink-muted);margin-top:2px;">
                          Books: ${(o.items || []).map((i) => escapeHtml(i.bookTitle)).join(', ')}
                        </div>
                        ${o.note ? `<div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">Note: ${escapeHtml(o.note)}</div>` : ''}
                        <div class="mono" style="font-size:11px;color:var(--ink-subtle);margin-top:4px;">${escapeHtml(formatIstDateTime(o.createdAt))}</div>
                      </div>
                      <div style="text-align:right;">
                        <div class="mono" style="font-size:18px;font-weight:800;">${formatInr(o.totalInr)}</div>
                        ${o.couponCode ? `<div class="mono" style="font-size:11px;color:var(--ink-muted);">Coupon: ${escapeHtml(o.couponCode)}</div>` : ''}
                      </div>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px dashed var(--border);">
                      <button type="button" class="btn btn-sm ${bucket === 'pending' ? 'btn-marigold' : ''}" data-order-stage="${escapeHtml(o.purchaseCode)}" data-stage="pending">Pending</button>
                      <button type="button" class="btn btn-sm ${bucket === 'paid' ? 'btn-primary' : ''}" data-order-stage="${escapeHtml(o.purchaseCode)}" data-stage="paid">Mark Paid &amp; Approve</button>
                      <button type="button" class="btn btn-sm ${bucket === 'delivered' ? 'btn-primary' : ''}" data-order-stage="${escapeHtml(o.purchaseCode)}" data-stage="delivered">Mark Delivered</button>
                      <button type="button" class="btn btn-sm ${bucket === 'rejected' ? 'btn-primary' : ''}" data-order-stage="${escapeHtml(o.purchaseCode)}" data-stage="rejected">Reject</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-copy-order-id="${escapeHtml(o.purchaseCode)}">Copy ID</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-delete-order="${escapeHtml(o.purchaseCode)}">Delete</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`
    }
  `;

  panel.querySelectorAll('[data-order-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      orderFilter = btn.dataset.orderFilter;
      renderOrdersTab(panel);
    });
  });

  document.getElementById('adminOrderSearch')?.addEventListener('input', (e) => {
    orderSearch = e.target.value || '';
    renderOrdersTab(panel);
  });

  panel.querySelectorAll('[data-order-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.orderStage;
      const stage = btn.dataset.stage;
      updateOrderStatusLocal(code, stage);
      showToast(`Order ${code} updated to ${stage}`, 'success');
      renderOrdersTab(panel);
    });
  });

  panel.querySelectorAll('[data-copy-order-id]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copyOrderId, 'Order ID copied'));
  });

  panel.querySelectorAll('[data-delete-order]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.deleteOrder;
      const ok = await confirmActionDialog({
        title: 'Delete order?',
        message: `Remove order ${code} from the local order list?`
      });
      if (!ok) return;
      deleteOrderInLocalSandbox(code);
      showToast(`Deleted order ${code}`);
      renderOrdersTab(panel);
    });
  });
}

function renderVisitorsTab(panel) {
  const stats = getVisitStats();
  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Private Analytics</div>
        <h3 style="font-size:21px;">Visitors</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Approximate browsers per day in IST. Admin sessions are excluded.</p>
      </div>
      <button type="button" class="btn btn-sm" id="adminRefreshVisitorsBtn">Refresh</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0;">
      <div class="admin-stat-card">
        <div class="field-label">Today (IST)</div>
        <div class="admin-stat-num">${stats.today.toLocaleString('en-IN')}</div>
      </div>
      <div class="admin-stat-card">
        <div class="field-label">Total recorded</div>
        <div class="admin-stat-num">${stats.total.toLocaleString('en-IN')}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;">
      <div class="admin-card-box">
        <h4 style="font-size:15px;margin-bottom:10px;">Recent daily counts</h4>
        ${
          stats.days.length === 0
            ? `<p style="font-size:13px;color:var(--ink-muted);">No visits recorded yet.</p>`
            : stats.days
                .map(
                  (d) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px;">
                    <span class="mono">${escapeHtml(d.day)}</span>
                    <strong>${d.visits.toLocaleString('en-IN')}</strong>
                  </div>`
                )
                .join('')
        }
      </div>

      <div class="admin-card-box">
        <h4 style="font-size:15px;margin-bottom:10px;">Latest 30 visits</h4>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:340px;overflow-y:auto;">
          ${
            stats.recent.length === 0
              ? `<p style="font-size:13px;color:var(--ink-muted);">No recent visits yet.</p>`
              : stats.recent
                  .map(
                    (v) => `<div style="padding:8px 10px;border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg);font-size:12.5px;">
                      <div style="display:flex;justify-content:space-between;gap:8px;">
                        <strong>${escapeHtml(v.page || '#home')}</strong>
                        <span class="tag">${escapeHtml(v.device || 'Desktop')}</span>
                      </div>
                      <div class="mono" style="font-size:11px;color:var(--ink-muted);margin-top:3px;">${escapeHtml(formatIstDateTime(v.ts))} IST</div>
                    </div>`
                  )
                  .join('')
          }
        </div>
      </div>
    </div>
  `;

  document.getElementById('adminRefreshVisitorsBtn')?.addEventListener('click', () => {
    renderVisitorsTab(panel);
    showToast('Visitor stats refreshed');
  });
}

function renderReviewsTab(panel) {
  const editing = editingReviewId ? state.reviews.find((r) => r.id === editingReviewId) : null;

  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Admin-Created Featured Comments</div>
        <h3 style="font-size:21px;">Reviews</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Create, edit, show/hide or delete featured reviews displayed on the Offers page.</p>
      </div>
    </div>

    <form id="adminReviewForm" class="admin-card-box" style="margin:14px 0;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div class="field-group">
        <label class="field-label" for="arName">Name *</label>
        <input id="arName" class="input-control" required maxlength="100" value="${escapeHtml(editing?.reviewerName || '')}" placeholder="Reader name" />
      </div>
      <div class="field-group">
        <label class="field-label" for="arRating">Rating</label>
        <select id="arRating" class="input-control">
          ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${(editing?.rating ?? 5) === n ? 'selected' : ''}>${n} ★</option>`).join('')}
        </select>
      </div>
      <div class="field-group" style="grid-column:1 / -1;">
        <label class="field-label" for="arBook">Book (optional)</label>
        <select id="arBook" class="input-control">
          <option value="">General Store Review</option>
          ${state.books
            .map(
              (b) => `<option value="${escapeHtml(b.id)}" ${editing?.bookId === b.id ? 'selected' : ''}>${escapeHtml(b.title)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field-group" style="grid-column:1 / -1;">
        <label class="field-label" for="arComment">Comment *</label>
        <textarea id="arComment" class="input-control" rows="3" required maxlength="1000" placeholder="Reader quote...">${escapeHtml(editing?.comment || '')}</textarea>
      </div>
      <label class="admin-check-row" style="grid-column:1 / -1;">
        <input id="arVisible" type="checkbox" ${editing?.isVisible !== false ? 'checked' : ''} />
        <span>Visible publicly</span>
      </label>
      <div style="grid-column:1 / -1;display:flex;gap:8px;">
        <button type="submit" class="btn btn-primary btn-sm">Save review</button>
        <button type="button" class="btn btn-sm btn-ghost" id="arClearBtn">Clear</button>
      </div>
    </form>

    <div style="display:flex;flex-direction:column;gap:10px;">
      ${
        state.reviews.length === 0
          ? `<div class="empty-state"><p>No reviews saved yet.</p></div>`
          : state.reviews
              .map(
                (r) => `
              <article class="admin-card-box" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div style="flex:1;min-width:220px;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>${escapeHtml(r.reviewerName)}</strong>
                    <span class="mono" style="color:var(--accent);">${'★'.repeat(r.rating || 5)}</span>
                    <span class="tag ${r.isVisible !== false ? 'tag-mint' : ''}">${r.isVisible !== false ? 'Visible' : 'Hidden'}</span>
                    <span class="tag">${r.isVerified ? 'Verified Purchase' : 'Featured Comment'}</span>
                  </div>
                  <div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(r.bookTitle || 'Hatke E-books')} · ${escapeHtml(r.createdAt || '')}</div>
                  <p style="font-size:13.5px;margin-top:6px;">${escapeHtml(r.comment)}</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-sm" data-edit-rev="${escapeHtml(r.id)}">Edit</button>
                  <button type="button" class="btn btn-sm" data-vis-rev="${escapeHtml(r.id)}">${r.isVisible !== false ? 'Hide' : 'Show'}</button>
                  <button type="button" class="btn btn-sm btn-ghost" data-del-rev="${escapeHtml(r.id)}">Delete</button>
                </div>
              </article>`
              )
              .join('')
      }
    </div>
  `;

  document.getElementById('arClearBtn')?.addEventListener('click', () => {
    editingReviewId = null;
    renderReviewsTab(panel);
  });

  document.getElementById('adminReviewForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const reviewerName = document.getElementById('arName')?.value.trim() || '';
    const rating = Number(document.getElementById('arRating')?.value || 5);
    const bookId = document.getElementById('arBook')?.value || '';
    const book = state.books.find((b) => String(b.id) === String(bookId));
    const comment = document.getElementById('arComment')?.value.trim() || '';
    const isVisible = Boolean(document.getElementById('arVisible')?.checked);
    if (!reviewerName || !comment) return;

    const existing = editingReviewId ? state.reviews.find((r) => r.id === editingReviewId) : null;
    const nextItem = {
      id: existing?.id || `rev-${Date.now()}`,
      bookId,
      bookTitle: book?.title || 'Hatke E-books',
      reviewerName,
      rating,
      comment,
      isVerified: existing?.isVerified ?? false,
      isVisible,
      createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10)
    };

    const next = existing
      ? state.reviews.map((r) => (r.id === existing.id ? nextItem : r))
      : [nextItem, ...state.reviews];
    saveAllReviews(next);
    editingReviewId = null;
    showToast('Review saved', 'success');
    renderReviewsTab(panel);
  });

  panel.querySelectorAll('[data-edit-rev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingReviewId = btn.dataset.editRev;
      renderReviewsTab(panel);
    });
  });

  panel.querySelectorAll('[data-vis-rev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = state.reviews.map((r) =>
        r.id === btn.dataset.visRev ? { ...r, isVisible: r.isVisible === false } : r
      );
      saveAllReviews(next);
      renderReviewsTab(panel);
    });
  });

  panel.querySelectorAll('[data-del-rev]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmActionDialog({ title: 'Delete review?', message: 'Remove this review permanently?' });
      if (!ok) return;
      saveAllReviews(state.reviews.filter((r) => r.id !== btn.dataset.delRev));
      showToast('Review deleted');
      renderReviewsTab(panel);
    });
  });
}

function renderCouponsTab(panel) {
  const editing = editingCouponId ? state.coupons.find((c) => c.id === editingCouponId) : null;

  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Discounts</div>
        <h3 style="font-size:21px;">Coupons</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Create percentage coupons with optional expiry date and usage limit.</p>
      </div>
    </div>

    <form id="adminCouponForm" class="admin-card-box" style="margin:14px 0;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div class="field-group">
        <label class="field-label" for="cpCode">Coupon Code *</label>
        <input id="cpCode" class="input-control mono" required maxlength="32" style="text-transform:uppercase;" placeholder="SAVE15" value="${escapeHtml(editing?.code || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="cpPct">Discount % *</label>
        <input id="cpPct" class="input-control" type="number" min="1" max="95" required value="${editing?.discountPercent ?? 15}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="cpExpiry">Expiry Date (optional)</label>
        <input id="cpExpiry" class="input-control" type="date" value="${escapeHtml(editing?.expiryDate || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="cpLimit">Usage Limit (optional)</label>
        <input id="cpLimit" class="input-control" type="number" min="1" placeholder="Unlimited" value="${editing?.usageLimit ?? ''}" />
      </div>
      <label class="admin-check-row" style="grid-column:1 / -1;">
        <input id="cpActive" type="checkbox" ${editing?.active !== false ? 'checked' : ''} />
        <span>Active</span>
      </label>
      <div style="grid-column:1 / -1;display:flex;gap:8px;">
        <button type="submit" class="btn btn-primary btn-sm">Save Coupon</button>
        ${editing ? `<button type="button" class="btn btn-sm btn-ghost" id="cpCancelBtn">Cancel</button>` : ''}
      </div>
    </form>

    <div style="display:flex;flex-direction:column;gap:10px;">
      ${
        state.coupons.length === 0
          ? `<div class="empty-state"><p>No coupons created yet.</p></div>`
          : state.coupons
              .map(
                (c) => `
              <article class="admin-card-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong class="mono" style="font-size:15px;">${escapeHtml(c.code)}</strong>
                    <span class="tag tag-marigold">${c.discountType === 'flat' ? `Flat ${formatInr(c.discountValue)} off` : `${c.discountPercent || c.discountValue}% OFF`}</span>
                    <span class="tag ${c.active !== false ? 'tag-mint' : ''}">${c.active !== false ? 'Active' : 'Inactive'}</span>
                  </div>
                  <div style="font-size:12px;color:var(--ink-muted);margin-top:4px;">
                    Used: ${Number(c.usedCount || 0)}${c.usageLimit ? ` / ${c.usageLimit}` : ''}
                    ${c.expiryDate ? ` · Expires ${escapeHtml(c.expiryDate)}` : ' · No expiry'}
                    ${c.minOrderInr ? ` · Min order ${formatInr(c.minOrderInr)}` : ''}
                  </div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-sm" data-toggle-cp="${escapeHtml(c.id)}">${c.active !== false ? 'Disable' : 'Enable'}</button>
                  <button type="button" class="btn btn-sm" data-edit-cp="${escapeHtml(c.id)}">Edit</button>
                  <button type="button" class="btn btn-sm btn-ghost" data-del-cp="${escapeHtml(c.id)}">Delete</button>
                </div>
              </article>`
              )
              .join('')
      }
    </div>
  `;

  document.getElementById('cpCancelBtn')?.addEventListener('click', () => {
    editingCouponId = null;
    renderCouponsTab(panel);
  });

  document.getElementById('adminCouponForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('cpCode')?.value.trim().toUpperCase() || '';
    const pct = Math.min(95, Math.max(1, Number(document.getElementById('cpPct')?.value) || 10));
    const expiryDate = document.getElementById('cpExpiry')?.value || '';
    const limitRaw = document.getElementById('cpLimit')?.value.trim() || '';
    const usageLimit = limitRaw ? Math.max(1, Number(limitRaw)) : null;
    const active = Boolean(document.getElementById('cpActive')?.checked);
    if (!code) return;

    const existing = editingCouponId ? state.coupons.find((c) => c.id === editingCouponId) : null;
    if (state.coupons.some((c) => c.code.toUpperCase() === code && c.id !== editingCouponId)) {
      showToast('A coupon with that code already exists', 'warn');
      return;
    }

    const record = {
      id: existing?.id || `cpn-${Date.now()}`,
      code,
      discountType: 'percent',
      discountPercent: pct,
      discountValue: pct,
      minOrderInr: existing?.minOrderInr || 0,
      expiryDate,
      usageLimit,
      usedCount: existing?.usedCount || 0,
      active,
      label: `${pct}% off`
    };

    const next = existing
      ? state.coupons.map((c) => (c.id === existing.id ? record : c))
      : [record, ...state.coupons];
    saveCoupons(next);
    editingCouponId = null;
    showToast(`Saved coupon ${code}`, 'success');
    renderCouponsTab(panel);
  });

  panel.querySelectorAll('[data-toggle-cp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = state.coupons.map((c) =>
        c.id === btn.dataset.toggleCp ? { ...c, active: c.active === false } : c
      );
      saveCoupons(next);
      renderCouponsTab(panel);
    });
  });

  panel.querySelectorAll('[data-edit-cp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingCouponId = btn.dataset.editCp;
      renderCouponsTab(panel);
    });
  });

  panel.querySelectorAll('[data-del-cp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmActionDialog({ title: 'Delete coupon?', message: 'Remove this coupon code?' });
      if (!ok) return;
      saveCoupons(state.coupons.filter((c) => c.id !== btn.dataset.delCp));
      showToast('Coupon deleted');
      renderCouponsTab(panel);
    });
  });
}

function renderWebsiteTab(panel) {
  const defaultMode = state.settings.defaultTheme === 'ink' ? 'ink' : 'paper';
  const seasonalThemes = state.settings.themeSettings || {
    festiveRibbon: { enabled: true, showInSettings: true, name: 'Campus Bundle Ribbon', desc: 'Top promo bar highlighting Pick-3 Bundle and live coupon codes.' }
  };

  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Homepage, Themes &amp; Default View</div>
        <h3 style="font-size:21px;">Website Management</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Change the hero title and featured book, manage themes, and set the default view for new visitors.</p>
      </div>
    </div>

    <form id="adminWebsiteForm" style="display:grid;gap:14px;margin-top:14px;">
      <div class="admin-card-box">
        <h4 style="font-size:15px;margin-bottom:10px;">Homepage</h4>
        <div class="field-group">
          <label class="field-label" for="wmHeroTitle">Hero title</label>
          <textarea id="wmHeroTitle" class="input-control" rows="2">${escapeHtml(state.settings.heroTitle || HATKE_CONFIG.heroTitle)}</textarea>
        </div>
        <div class="field-group" style="margin-top:10px;">
          <label class="field-label" for="wmFeaturedBook">Featured book</label>
          <select id="wmFeaturedBook" class="input-control">
            ${state.books
              .map(
                (b) => `<option value="${escapeHtml(b.id)}" ${String(state.settings.featuredBookId) === String(b.id) ? 'selected' : ''}>${escapeHtml(b.title)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="admin-card-box">
        <h4 style="font-size:15px;margin-bottom:6px;">Theme manager</h4>
        <p style="font-size:12.5px;color:var(--ink-muted);margin-bottom:10px;">Manage storefront surface modules without deleting them.</p>
        ${Object.entries(seasonalThemes)
          .map(
            ([id, t]) => `
          <div style="padding:12px;border-radius:var(--r-sm);border:1px solid var(--border);background:var(--bg);">
            <strong>${escapeHtml(t.name || id)}</strong>
            <p style="font-size:12px;color:var(--ink-muted);margin:3px 0 8px;">${escapeHtml(t.desc || '')}</p>
            <label class="admin-check-row">
              <input type="checkbox" data-theme-mgr="${escapeHtml(id)}" ${t.enabled !== false ? 'checked' : ''} />
              <span>Active on website</span>
            </label>
          </div>`
          )
          .join('')}
      </div>

      <div class="admin-card-box">
        <h4 style="font-size:15px;margin-bottom:6px;">Default view</h4>
        <p style="font-size:12.5px;color:var(--ink-muted);margin-bottom:10px;">Choose whether new visitors start in Paper (light) or Ink (dark) mode.</p>
        <div style="display:flex;gap:8px;">
          <button type="button" class="filter-pill ${defaultMode === 'paper' ? 'is-active' : ''}" id="wmDefaultLight">☀ Paper (Light)</button>
          <button type="button" class="filter-pill ${defaultMode === 'ink' ? 'is-active' : ''}" id="wmDefaultDark">☾ Ink (Dark)</button>
        </div>
      </div>

      <button type="submit" class="btn btn-primary">Save Website Settings</button>
    </form>
  `;

  let pickedDefault = defaultMode;
  document.getElementById('wmDefaultLight')?.addEventListener('click', () => {
    pickedDefault = 'paper';
    document.getElementById('wmDefaultLight')?.classList.add('is-active');
    document.getElementById('wmDefaultDark')?.classList.remove('is-active');
  });
  document.getElementById('wmDefaultDark')?.addEventListener('click', () => {
    pickedDefault = 'ink';
    document.getElementById('wmDefaultDark')?.classList.add('is-active');
    document.getElementById('wmDefaultLight')?.classList.remove('is-active');
  });

  document.getElementById('adminWebsiteForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const heroTitle = document.getElementById('wmHeroTitle')?.value.trim() || HATKE_CONFIG.heroTitle;
    const featuredBookId = document.getElementById('wmFeaturedBook')?.value || state.books[0]?.id || '';
    const nextThemeSettings = { ...seasonalThemes };
    panel.querySelectorAll('[data-theme-mgr]').forEach((cb) => {
      const id = cb.dataset.themeMgr;
      if (nextThemeSettings[id]) nextThemeSettings[id] = { ...nextThemeSettings[id], enabled: cb.checked };
    });
    saveSiteSettings({ heroTitle, featuredBookId, defaultTheme: pickedDefault, themeSettings: nextThemeSettings });
    showToast('Website settings saved', 'success');
  });
}

function renderSettingsTab(panel) {
  const s = state.settings;
  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Storefront Configuration</div>
        <h3 style="font-size:21px;">Business Settings</h3>
        <p style="font-size:13px;color:var(--ink-muted);">All changes reflect immediately across the storefront, checkout QR, and footer.</p>
      </div>
    </div>

    <form id="adminBizSettingsForm" class="admin-card-box" style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div class="field-group">
        <label class="field-label" for="bsBrand">Brand name *</label>
        <input id="bsBrand" class="input-control" required value="${escapeHtml(s.brandName || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="bsCreators">Creators line</label>
        <input id="bsCreators" class="input-control" value="${escapeHtml(s.creators || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="bsUpi">UPI ID *</label>
        <input id="bsUpi" class="input-control mono" required value="${escapeHtml(s.upiId || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="bsEmail">Support email</label>
        <input id="bsEmail" class="input-control" type="email" value="${escapeHtml(s.supportEmail || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="bsTelegram">Support Telegram URL</label>
        <input id="bsTelegram" class="input-control" type="url" value="${escapeHtml(s.telegramLink || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="bsInstagram">Instagram URL</label>
        <input id="bsInstagram" class="input-control" type="url" value="${escapeHtml(s.instagramLink || '')}" />
      </div>
      <button type="submit" class="btn btn-primary" style="grid-column:1 / -1;">Save Settings</button>
    </form>
  `;

  document.getElementById('adminBizSettingsForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSiteSettings({
      brandName: document.getElementById('bsBrand')?.value.trim() || HATKE_CONFIG.brandName,
      creators: document.getElementById('bsCreators')?.value.trim() || HATKE_CONFIG.creators,
      upiId: document.getElementById('bsUpi')?.value.trim() || HATKE_CONFIG.upiId,
      supportEmail: document.getElementById('bsEmail')?.value.trim() || '',
      telegramLink: document.getElementById('bsTelegram')?.value.trim() || '',
      instagramLink: document.getElementById('bsInstagram')?.value.trim() || ''
    });
    showToast('Business settings saved', 'success');
  });
}

function renderDataTab(panel) {
  panel.innerHTML = `
    <div class="admin-section-head">
      <div>
        <div class="section-kicker">Portability</div>
        <h3 style="font-size:21px;">Backup / Restore</h3>
        <p style="font-size:13px;color:var(--ink-muted);">Export your full store JSON or restore from a backup file.</p>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:14px;">
      <div class="admin-card-box">
        <h4 style="font-size:16px;">Export Store Data</h4>
        <p style="font-size:13px;color:var(--ink-muted);margin:6px 0 14px;">Download books, reviews, coupons, orders and business settings as a JSON file.</p>
        <button type="button" class="btn btn-primary" id="adminExportBtn">Export Store Data</button>
      </div>

      <div class="admin-card-box">
        <h4 style="font-size:16px;">Import Store Data</h4>
        <p style="font-size:13px;color:var(--ink-muted);margin:6px 0 10px;">Select a previously exported store JSON backup to restore.</p>
        <input id="adminImportFile" type="file" accept="application/json,.json" class="input-control" style="padding:8px;margin-bottom:10px;" />
        <button type="button" class="btn" id="adminImportBtn">Import Store Data</button>
      </div>
    </div>
  `;

  document.getElementById('adminExportBtn')?.addEventListener('click', () => {
    const backup = exportStoreSnapshot();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hatke-ebooks-store-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported', 'success');
  });

  document.getElementById('adminImportBtn')?.addEventListener('click', async () => {
    const fileInput = document.getElementById('adminImportFile');
    const file = fileInput?.files?.[0];
    if (!file) {
      showToast('Choose a JSON backup file first', 'warn');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      importStoreSnapshot(parsed);
      showToast('Store data imported!', 'success');
      if (fileInput) fileInput.value = '';
      notify('catalog');
    } catch (err) {
      showToast(err.message || 'Import failed. Check JSON format.', 'warn');
    }
  });
}

function renderAdminShell(container, { onClose } = {}) {
  if (!isAuthenticated()) {
    renderLoginScreen(container, { onClose });
    return;
  }

  const tabs = [
    { id: 'books', label: 'Books' },
    { id: 'purchases', label: 'Orders' },
    { id: 'visitors', label: 'Visitors' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'coupons', label: 'Coupons' },
    { id: 'showcase', label: 'Website Management' },
    { id: 'settings', label: 'Settings' },
    { id: 'data', label: 'Backup / Restore' }
  ];

  container.innerHTML = `
    <div class="admin-tabs-bar" role="tablist" aria-label="Admin sections">
      ${tabs
        .map(
          (t) => `<button type="button" class="filter-pill ${activeAdminTab === t.id ? 'is-active' : ''}" data-admin-tab="${t.id}">${escapeHtml(t.label)}</button>`
        )
        .join('')}
      <button type="button" class="btn btn-sm btn-ghost" id="adminPortalLogoutBtn" style="margin-left:auto;">Log out</button>
    </div>
    <div id="adminPortalTabBody" style="margin-top:16px;"></div>
  `;

  const body = document.getElementById('adminPortalTabBody');
  const renderTab = () => {
    container.querySelectorAll('[data-admin-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.adminTab === activeAdminTab);
    });
    if (!body) return;
    if (activeAdminTab === 'books') renderBooksTab(body);
    else if (activeAdminTab === 'purchases') renderOrdersTab(body);
    else if (activeAdminTab === 'visitors') renderVisitorsTab(body);
    else if (activeAdminTab === 'reviews') renderReviewsTab(body);
    else if (activeAdminTab === 'coupons') renderCouponsTab(body);
    else if (activeAdminTab === 'showcase') renderWebsiteTab(body);
    else if (activeAdminTab === 'settings') renderSettingsTab(body);
    else if (activeAdminTab === 'data') renderDataTab(body);
  };

  container.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeAdminTab = btn.dataset.adminTab;
      renderTab();
    });
  });

  document.getElementById('adminPortalLogoutBtn')?.addEventListener('click', () => {
    clearAdminSession();
    showToast('Logged out of Admin Portal');
    renderLoginScreen(container, { onClose });
  });

  renderTab();
}

export function openAdminPortalModal() {
  let backdrop = document.getElementById('adminPortalOverlay');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'adminPortalOverlay';
    backdrop.className = 'overlay-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'adminPortalModalTitle');
    backdrop.innerHTML = `
      <div class="modal-panel admin-modal-wide">
        <div class="panel-head">
          <div>
            <div class="section-kicker" style="margin-bottom:2px;">Owner Only</div>
            <h3 id="adminPortalModalTitle">${escapeHtml(state.settings.brandName || 'Hatke E-books')} Admin Portal</h3>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="closeAdminPortalBtn" aria-label="Close admin portal">✕</button>
        </div>
        <div class="panel-body" id="adminPortalBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAdminPortalModal();
    });
    document.getElementById('closeAdminPortalBtn')?.addEventListener('click', closeAdminPortalModal);
  }

  hostElement = document.getElementById('adminPortalBody');
  backdrop.hidden = false;
  if (releaseAdminEscape) releaseAdminEscape();
  releaseAdminEscape = bindEscapeClose(closeAdminPortalModal);
  renderAdminShell(hostElement, { onClose: closeAdminPortalModal });
}

export function closeAdminPortalModal() {
  const backdrop = document.getElementById('adminPortalOverlay');
  if (backdrop) backdrop.hidden = true;
  if (releaseAdminEscape) {
    releaseAdminEscape();
    releaseAdminEscape = null;
  }
}

export function mountStandaloneAdmin(container) {
  hostElement = container;
  renderAdminShell(container);
}
