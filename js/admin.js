// ============================================================================
// HATKE E-BOOKS — MODULAR ADMIN PORTAL
// Supports Sandbox Preview Mode locally & Supabase Auth when configured.
// ============================================================================

import { getPendingSetupItems, HATKE_CONFIG, isSupabaseConfigured } from './config.js';
import { formatInr } from './services/pricing.js';
import { applyTheme, saveSandboxBooks, state, toggleTheme } from './services/store.js';
import {
  adminSignIn,
  approveOrderInLocalSandbox,
  clearAdminSession,
  deleteOrderInLocalSandbox,
  getSavedAdminSession,
  loadStorefrontData,
  updateOrderInLocalSandbox
} from './services/supabase-client.js';
import { copyText, escapeHtml, formatCategoryLabel, formatLanguageLabel, showToast } from './utils/dom.js';

let activeTab = location.hash === '#setup' ? 'setup' : 'orders';
let orderFilter = 'all';

function renderAdminStats() {
  const host = document.getElementById('adminStats');
  if (!host) return;

  const pendingCount = state.orders.filter((o) => o.approvalStatus === 'pending').length;
  const approvedOrders = state.orders.filter((o) => o.approvalStatus === 'approved');
  const revenueInr = approvedOrders.reduce((s, o) => s + (Number(o.totalInr) || 0), 0);
  const pendingSetup = getPendingSetupItems().filter((i) => i.pending).length;

  host.innerHTML = `
    <div class="admin-stat-card">
      <div class="field-label">Catalog Books</div>
      <div class="admin-stat-num">${state.books.length}</div>
    </div>
    <div class="admin-stat-card">
      <div class="field-label">Pending Orders</div>
      <div class="admin-stat-num" style="color:var(--accent);">${pendingCount}</div>
    </div>
    <div class="admin-stat-card">
      <div class="field-label">Approved Revenue</div>
      <div class="admin-stat-num" style="color:var(--mint);">${formatInr(revenueInr)}</div>
    </div>
    <div class="admin-stat-card">
      <div class="field-label">Pending Placeholders</div>
      <div class="admin-stat-num">${pendingSetup}</div>
    </div>
  `;
}

function renderOrdersTab(panel) {
  const filtered = state.orders.filter((o) => orderFilter === 'all' || o.approvalStatus === orderFilter);

  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
      <div>
        <h3>Orders Approval Queue</h3>
        <p style="font-size:13px;color:var(--ink-muted);">
          Approve paid UPI orders to unlock full delivery in the customer's My Library.
        </p>
      </div>
      <div class="pill-group">
        ${['all', 'pending', 'approved', 'rejected']
          .map(
            (st) => `
          <button type="button" class="filter-pill ${orderFilter === st ? 'is-active' : ''}" data-order-filter="${st}">
            ${st.toUpperCase()}
          </button>`
          )
          .join('')}
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="empty-state">
            <h3>No ${orderFilter === 'all' ? '' : orderFilter} orders yet</h3>
            <p style="color:var(--ink-muted);margin-top:6px;">
              Create a test order in the storefront (<a href="index.html">index.html</a>) to see it appear live here!
            </p>
          </div>`
        : `<div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Student &amp; Contact</th>
                  <th>Books</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map((o) => {
                    const isApproved = o.approvalStatus === 'approved';
                    return `
                      <tr>
                        <td class="mono" style="font-weight:700;">${escapeHtml(o.purchaseCode)}</td>
                        <td>
                          <strong>${escapeHtml(o.customerName)}</strong>
                          <div style="font-size:12px;color:var(--ink-muted);">
                            ${escapeHtml(o.whatsapp || o.telegram || 'No contact')}
                          </div>
                        </td>
                        <td>${(o.items || []).map((i) => escapeHtml(i.bookTitle)).join(', ')}</td>
                        <td class="mono" style="font-weight:700;">${formatInr(o.totalInr)}</td>
                        <td>
                          <span class="tag ${isApproved ? 'tag-mint' : o.approvalStatus === 'rejected' ? 'tag-accent' : 'tag-marigold'}">
                            ${escapeHtml(o.approvalStatus)} / ${escapeHtml(o.deliveryStatus || 'pending')}
                          </span>
                        </td>
                        <td>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            ${
                              !isApproved
                                ? `<button type="button" class="btn btn-primary btn-sm" data-approve="${escapeHtml(o.purchaseCode)}">Approve &amp; Unlock</button>`
                                : `<button type="button" class="btn btn-sm" data-delivered="${escapeHtml(o.purchaseCode)}">Mark Delivered</button>`
                            }
                            <button type="button" class="btn btn-sm btn-ghost" data-copy-order="${escapeHtml(o.purchaseCode)}">Copy</button>
                            ${
                              o.approvalStatus !== 'approved'
                                ? `<button type="button" class="btn btn-sm btn-ghost" data-delete-order="${escapeHtml(o.purchaseCode)}">Delete</button>`
                                : ''
                            }
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>`
    }
  `;

  panel.querySelectorAll('[data-order-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      orderFilter = btn.dataset.orderFilter;
      renderAdminPanel();
    });
  });

  panel.querySelectorAll('[data-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      approveOrderInLocalSandbox(btn.dataset.approve);
      showToast(`Approved ${btn.dataset.approve} — unlocked in My Library!`, 'success');
      renderAdminStats();
      renderAdminPanel();
    });
  });

  panel.querySelectorAll('[data-delivered]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateOrderInLocalSandbox(btn.dataset.delivered, { deliveryStatus: 'delivered' });
      showToast(`Marked ${btn.dataset.delivered} delivered`, 'success');
      renderAdminPanel();
    });
  });

  panel.querySelectorAll('[data-delete-order]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteOrderInLocalSandbox(btn.dataset.deleteOrder);
      showToast(`Deleted unresolved order ${btn.dataset.deleteOrder}`);
      renderAdminStats();
      renderAdminPanel();
    });
  });

  panel.querySelectorAll('[data-copy-order]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = state.orders.find((o) => o.purchaseCode === btn.dataset.copyOrder);
      if (order) {
        copyText(
          `${order.purchaseCode} | ${order.customerName} | ${formatInr(order.totalInr)} | ${(order.items || []).map((i) => i.bookTitle).join(', ')}`,
          'Order summary copied!'
        );
      }
    });
  });
}

function renderCatalogTab(panel) {
  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
      <div>
        <h3>Catalog &amp; Supabase Storage Manager</h3>
        <p style="font-size:13px;color:var(--ink-muted);">
          Books live in relational <code>public.books</code>; covers, samples, and full PDFs belong in Supabase Storage buckets.
        </p>
      </div>
    </div>

    <form id="adminAddBookForm" class="admin-form-grid" style="margin-bottom:22px;padding:16px;border-radius:var(--r-md);border:1px solid var(--border);background:var(--bg);">
      <div class="field-group">
        <label class="field-label" for="abTitle">Book Title *</label>
        <input id="abTitle" class="input-control" type="text" required placeholder="e.g. System Design Zine" />
      </div>
      <div class="field-group">
        <label class="field-label" for="abSub">Subtitle *</label>
        <input id="abSub" class="input-control" type="text" required placeholder="Short student-friendly hook" />
      </div>
      <div class="field-group">
        <label class="field-label" for="abCat">Category</label>
        <select id="abCat" class="input-control">
          <option value="coding">Coding &amp; Tech</option>
          <option value="plans">30-Day Plans</option>
          <option value="comics">Indie Comics</option>
          <option value="growth">Focus &amp; Mind</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="abLang">Language</label>
        <select id="abLang" class="input-control">
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="bilingual">HI + EN</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="abPrice">Sale Price (₹)</label>
        <input id="abPrice" class="input-control" type="number" min="0" value="29" required />
      </div>
      <div class="field-group">
        <label class="field-label" for="abMrp">MRP (₹)</label>
        <input id="abMrp" class="input-control" type="number" min="0" value="79" required />
      </div>
      <div style="grid-column:1 / -1;">
        <button type="submit" class="btn btn-primary btn-sm">+ Add to Sandbox Catalog</button>
      </div>
    </form>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Category</th>
            <th>Language</th>
            <th>Price</th>
            <th>Storage Bucket Targets</th>
          </tr>
        </thead>
        <tbody>
          ${state.books
            .map(
              (b) => `
            <tr>
              <td class="mono" style="font-size:12px;">${escapeHtml(b.id)}</td>
              <td><strong>${escapeHtml(b.title)}</strong></td>
              <td>${escapeHtml(formatCategoryLabel(b.category))}</td>
              <td>${escapeHtml(formatLanguageLabel(b.language))}</td>
              <td class="mono">${formatInr(b.priceInr)} <span style="color:var(--ink-subtle);text-decoration:line-through;">${formatInr(b.mrpInr)}</span></td>
              <td class="mono" style="font-size:11.5px;color:var(--ink-muted);">covers/${escapeHtml(b.slug)}.webp</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('adminAddBookForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('abTitle')?.value.trim() || '';
    const subtitle = document.getElementById('abSub')?.value.trim() || '';
    const category = document.getElementById('abCat')?.value || 'coding';
    const language = document.getElementById('abLang')?.value || 'en';
    const priceInr = Number(document.getElementById('abPrice')?.value || 19);
    const mrpInr = Math.max(priceInr, Number(document.getElementById('abMrp')?.value || priceInr));

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `book-${Date.now()}`;
    const newBook = {
      id: `htk-${slug.slice(0, 18)}-${Math.random().toString(36).slice(2, 5)}`,
      slug,
      title,
      subtitle,
      description: subtitle,
      category,
      language,
      editionGroup: null,
      priceInr,
      mrpInr,
      pageCount: 36,
      rating: 5.0,
      reviewCount: 0,
      isFeatured: false,
      isSamplePlaceholder: true,
      tags: ['New'],
      palette: { bg: '#FFF1D6', primary: '#E23B1D', secondary: '#E23B1D', ink: '#181412' },
      samplePages: [{ heading: `${title} (Preview)`, body: [subtitle] }]
    };

    saveSandboxBooks([newBook, ...state.books]);
    showToast(`Added "${title}" to catalog!`, 'success');
    renderAdminStats();
    renderAdminPanel();
  });
}

function renderSetupTab(panel) {
  const items = getPendingSetupItems();
  panel.innerHTML = `
    <div style="margin-bottom:16px;">
      <h3>Pending Accounts &amp; Launch Placeholders</h3>
      <p style="font-size:13.5px;color:var(--ink-muted);">
        Everything below is marked <code>[PLACEHOLDER]</code> in <code>js/config.js</code> and <code>supabase/schema.sql</code> until your new Hatke E-books accounts are ready.
      </p>
    </div>

    <div style="display:flex;flex-direction:column;gap:10px;">
      ${items
        .map(
          (item) => `
        <div class="checklist-item">
          <div>
            <strong>${escapeHtml(item.key)}</strong>
            <div class="mono" style="font-size:12px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(item.value)}</div>
          </div>
          <span class="tag ${item.pending ? 'tag-marigold' : 'tag-mint'}">
            ${item.pending ? 'PENDING' : 'CONFIGURED'}
          </span>
        </div>`
        )
        .join('')}
    </div>

    <div style="margin-top:20px;padding:16px;border-radius:var(--r-md);border:1.5px dashed var(--border-strong);background:var(--bg);">
      <h4 style="font-size:15px;">Next Steps When Your Accounts Are Ready</h4>
      <ol style="margin:8px 0 0;padding-left:20px;font-size:13.5px;color:var(--ink-muted);display:flex;flex-direction:column;gap:5px;">
        <li>Create new Supabase project &amp; run <code>supabase/schema.sql</code> in SQL Editor.</li>
        <li>Create Storage buckets: <code>covers</code> (public), <code>samples</code> (public), and <code>ebooks-private</code> (private).</li>
        <li>Update <code>js/config.js</code> with your new Gmail, GitHub repo, Supabase URL + Anon Key, UPI ID, and creator names.</li>
        <li>Deploy <code>supabase/functions/send-purchase-telegram/index.ts</code> if you want Telegram Approve/Reject alerts.</li>
      </ol>
    </div>
  `;
}

function renderAdminPanel() {
  const panel = document.getElementById('adminPanel');
  if (!panel) return;

  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.adminTab === activeTab);
  });

  if (activeTab === 'orders') renderOrdersTab(panel);
  else if (activeTab === 'catalog') renderCatalogTab(panel);
  else renderSetupTab(panel);
}

async function initAdmin() {
  applyTheme(state.theme);
  await loadStorefrontData();

  const authCard = document.getElementById('adminAuthCard');
  const workspace = document.getElementById('adminWorkspace');
  const modeTag = document.getElementById('adminModeTag');
  const themeBtn = document.getElementById('adminThemeBtn');

  if (themeBtn) {
    themeBtn.textContent = state.theme === 'ink' ? '☀ Paper' : '☾ Ink';
    themeBtn.addEventListener('click', () => {
      toggleTheme();
      themeBtn.textContent = state.theme === 'ink' ? '☀ Paper' : '☾ Ink';
    });
  }

  const configured = isSupabaseConfigured();
  const session = getSavedAdminSession();

  if (modeTag) {
    modeTag.textContent = configured ? 'SUPABASE CONNECTED' : 'SANDBOX PREVIEW MODE';
  }

  if (!configured || session) {
    if (authCard) authCard.hidden = true;
    if (workspace) workspace.hidden = false;
    renderAdminStats();
    renderAdminPanel();
  } else {
    if (authCard) authCard.hidden = false;
    if (workspace) workspace.hidden = true;
  }

  document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('adminEmailInput')?.value.trim() || '';
    const password = document.getElementById('adminPasswordInput')?.value || '';
    try {
      await adminSignIn(email, password);
      if (authCard) authCard.hidden = true;
      if (workspace) workspace.hidden = false;
      renderAdminStats();
      renderAdminPanel();
      showToast('Signed in to Hatke Admin', 'success');
    } catch (err) {
      showToast(err.message, 'warn');
    }
  });

  document.getElementById('adminLogoutBtn')?.addEventListener('click', () => {
    clearAdminSession();
    if (configured) location.reload();
    else showToast('Running in local Sandbox Mode (no remote session active)');
  });

  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.adminTab;
      renderAdminPanel();
    });
  });

  window.addEventListener('storage', () => {
    renderAdminStats();
    renderAdminPanel();
  });
}

initAdmin().catch((err) => console.error('Admin init error:', err));
