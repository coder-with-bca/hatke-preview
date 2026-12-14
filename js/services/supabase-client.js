// ============================================================================
// HATKE E-BOOKS — DATA ADAPTER (LOCAL STORE + OPTIONAL SUPABASE)
// ============================================================================

import { HATKE_CONFIG, isSupabaseConfigured } from '../config.js';
import { SAMPLE_BOOKS, SAMPLE_REVIEWS } from '../data/sample-catalog.js';
import { validateLocalCoupon } from './pricing.js';
import {
  addSandboxReview,
  incrementCouponUsage,
  loadCoupons,
  loadSandboxBooksFallback,
  loadSandboxReviews,
  readJson,
  saveOrderToken,
  state,
  STORAGE_KEYS,
  updateSavedOrders,
  writeJson
} from './store.js';

const SUPABASE_SESSION_KEY = 'hatke-supabase-session-v1';

function getSupabaseHeaders(accessToken = '') {
  const token = accessToken || HATKE_CONFIG.supabaseAnonKey;
  return {
    apikey: HATKE_CONFIG.supabaseAnonKey,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
}

async function supabaseRest(path, options = {}, accessToken = '') {
  const url = `${HATKE_CONFIG.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...getSupabaseHeaders(accessToken),
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Supabase error ${res.status}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function supabaseRpc(fnName, payload, accessToken = '') {
  return supabaseRest(`rpc/${fnName}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }, accessToken);
}

export function generateAccessToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateLocalOrderCode() {
  const existing = new Set((state.orders || []).map((o) => o.purchaseCode));
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `HTK-${num}`;
    if (!existing.has(code)) return code;
  }
  return `HTK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function loadStorefrontData() {
  loadCoupons();
  if (!isSupabaseConfigured()) {
    state.mode = 'preview';
    state.books = loadSandboxBooksFallback(SAMPLE_BOOKS);
    state.reviews = loadSandboxReviews(SAMPLE_REVIEWS);
    return { mode: 'preview' };
  }

  try {
    const [booksRows, settingsRows, reviewRows] = await Promise.all([
      supabaseRest('books?is_published=eq.true&is_archived=eq.false&order=sort_order.asc'),
      supabaseRest('store_settings?id=eq.1'),
      supabaseRest('reviews?is_published=eq.true&order=created_at.desc&limit=12')
    ]);

    const settings = settingsRows?.[0];
    if (settings) {
      state.settings = {
        ...state.settings,
        brandName: settings.brand_name || state.settings.brandName,
        creators: settings.creators || state.settings.creators,
        upiId: settings.upi_id || state.settings.upiId,
        upiPayeeName: settings.upi_payee_name || state.settings.upiPayeeName,
        supportEmail: settings.support_email || state.settings.supportEmail,
        telegramSupport: settings.telegram_handle || state.settings.telegramSupport,
        instagramHandle: settings.instagram_handle || state.settings.instagramHandle
      };
    }

    state.books = (booksRows || []).map((row) => ({
      id: row.id,
      bookCode: row.book_code || String(row.id).toUpperCase(),
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      description: row.description,
      category: row.category,
      language: row.language,
      editionGroup: row.edition_group,
      priceInr: row.price_inr,
      mrpInr: row.mrp_inr,
      pageCount: row.page_count,
      coverUrl: row.cover_path
        ? `${HATKE_CONFIG.supabaseUrl}/storage/v1/object/public/${HATKE_CONFIG.buckets.covers}/${row.cover_path}`
        : '',
      sampleUrl: row.sample_path
        ? `${HATKE_CONFIG.supabaseUrl}/storage/v1/object/public/${HATKE_CONFIG.buckets.samples}/${row.sample_path}`
        : '',
      tags: row.tags || [],
      subjects: row.tags || [],
      isFeatured: Boolean(row.is_featured),
      status: 'active',
      free: Number(row.price_inr) <= 0
    }));

    state.reviews = (reviewRows || []).map((r) => ({
      id: r.id,
      bookId: r.book_id,
      bookTitle: state.books.find((b) => b.id === r.book_id)?.title || 'Hatke E-book',
      reviewerName: r.reviewer_name,
      rating: r.rating,
      comment: r.comment,
      isVerified: Boolean(r.is_verified),
      isVisible: true,
      createdAt: (r.created_at || '').slice(0, 10)
    }));

    state.mode = 'supabase';
    return { mode: 'supabase' };
  } catch (err) {
    console.warn('Supabase fetch failed; using local store.', err);
    state.mode = 'preview';
    state.books = loadSandboxBooksFallback(SAMPLE_BOOKS);
    state.reviews = loadSandboxReviews(SAMPLE_REVIEWS);
    return { mode: 'preview', error: err.message };
  }
}

export async function validateCouponRemote(code, amountAfterBundle) {
  if (!isSupabaseConfigured()) {
    return validateLocalCoupon(code, amountAfterBundle);
  }
  return supabaseRpc('validate_coupon', {
    p_code: code,
    p_subtotal_inr: amountAfterBundle
  });
}

export async function createOrder({ books, customerName, contact, note = '', couponCode = '', totals }) {
  const accessToken = generateAccessToken();
  const cleanContact = String(contact || '').trim();
  const isEmail = cleanContact.includes('@') && !cleanContact.startsWith('@');

  if (isSupabaseConfigured()) {
    const res = await supabaseRpc('create_cart_order', {
      p_book_ids: books.map((b) => b.id),
      p_customer_name: customerName,
      p_whatsapp: isEmail ? '' : cleanContact,
      p_telegram: cleanContact.startsWith('@') ? cleanContact : '',
      p_coupon_code: couponCode || null,
      p_access_token: accessToken
    });

    const record = {
      purchaseCode: res.purchase_code,
      accessToken,
      customerName,
      contact: cleanContact,
      whatsapp: isEmail ? '' : cleanContact,
      telegram: cleanContact.startsWith('@') ? cleanContact : '',
      email: isEmail ? cleanContact : '',
      note,
      couponCode: couponCode || '',
      totalInr: res.total_inr,
      paymentStatus: res.payment_status || 'pending',
      approvalStatus: res.approval_status || 'pending',
      deliveryStatus: 'pending',
      customerConfirmedPayment: false,
      createdAt: new Date().toISOString(),
      items: books.map((b) => ({
        bookId: b.id,
        bookTitle: b.title,
        language: b.language,
        unitPriceInr: b.priceInr,
        fileLink: b.fileLink || '',
        unlocked: false
      }))
    };
    saveOrderToken(record);
    return record;
  }

  const allFree = books.every((b) => b.free || Number(b.priceInr) <= 0);
  const record = {
    purchaseCode: generateLocalOrderCode(),
    accessToken,
    customerName,
    contact: cleanContact,
    whatsapp: isEmail ? '' : cleanContact,
    telegram: cleanContact.startsWith('@') ? cleanContact : '',
    email: isEmail ? cleanContact : '',
    note,
    couponCode: totals?.couponCode || '',
    subtotalInr: totals?.subtotalInr || 0,
    bundleDiscountInr: totals?.bundleDiscountInr || 0,
    couponDiscountInr: totals?.couponDiscountInr || 0,
    totalInr: totals?.totalInr || 0,
    paymentStatus: allFree ? 'paid' : 'pending',
    approvalStatus: allFree ? 'approved' : 'pending',
    deliveryStatus: allFree ? 'delivered' : 'pending',
    customerConfirmedPayment: allFree,
    createdAt: new Date().toISOString(),
    items: books.map((b) => ({
      bookId: b.id,
      bookTitle: b.title,
      language: b.language,
      unitPriceInr: b.priceInr,
      fileLink: b.fileLink || '',
      unlocked: allFree
    }))
  };
  if (totals?.couponCode) {
    incrementCouponUsage(totals.couponCode);
  }
  saveOrderToken(record);
  return record;
}

export async function refreshOrderStatus(purchaseCode, accessToken) {
  const code = String(purchaseCode || '').trim().toUpperCase();
  const tok = String(accessToken || '').trim();
  if (!isSupabaseConfigured()) {
    const found = state.orders.find(
      (o) => String(o.purchaseCode).toUpperCase() === code && (!tok || o.accessToken === tok)
    );
    return found || null;
  }

  const res = await supabaseRpc('restore_my_purchase_token', {
    p_purchase_code: code,
    p_access_token: tok
  });
  if (!res?.found) return null;

  const updated = {
    purchaseCode: res.purchase_code,
    accessToken: tok,
    customerName: res.customer_name,
    totalInr: res.total_inr,
    paymentStatus: res.payment_status,
    approvalStatus: res.approval_status,
    deliveryStatus: res.delivery_status,
    createdAt: res.created_at,
    items: (res.items || []).map((it) => ({
      bookId: it.book_id,
      bookTitle: it.book_title,
      language: it.language,
      unitPriceInr: it.unit_price_inr,
      unlocked: Boolean(it.unlocked),
      storageBucket: it.storage_bucket,
      storagePath: it.storage_path,
      externalFallbackUrl: it.external_fallback_url
    }))
  };
  saveOrderToken(updated);
  return updated;
}

export function markCustomerPaidLocal(purchaseCode) {
  const next = state.orders.map((order) =>
    order.purchaseCode === purchaseCode ? { ...order, customerConfirmedPayment: true } : order
  );
  updateSavedOrders(next);
}

export function approveOrderInLocalSandbox(purchaseCode) {
  updateOrderStatusLocal(purchaseCode, 'paid');
}

export function updateOrderStatusLocal(purchaseCode, nextStage) {
  const next = state.orders.map((order) => {
    if (order.purchaseCode !== purchaseCode) return order;
    let paymentStatus = order.paymentStatus;
    let approvalStatus = order.approvalStatus;
    let deliveryStatus = order.deliveryStatus;

    if (nextStage === 'pending') {
      paymentStatus = 'pending';
      approvalStatus = 'pending';
      deliveryStatus = 'pending';
    } else if (nextStage === 'paid') {
      paymentStatus = 'paid';
      approvalStatus = 'approved';
      deliveryStatus = order.deliveryStatus === 'delivered' ? 'delivered' : 'pending';
    } else if (nextStage === 'delivered') {
      paymentStatus = 'paid';
      approvalStatus = 'approved';
      deliveryStatus = 'delivered';
    } else if (nextStage === 'rejected') {
      paymentStatus = 'rejected';
      approvalStatus = 'rejected';
      deliveryStatus = 'rejected';
    }

    const unlocked = paymentStatus === 'paid' && approvalStatus === 'approved';
    return {
      ...order,
      paymentStatus,
      approvalStatus,
      deliveryStatus,
      items: (order.items || []).map((it) => ({ ...it, unlocked }))
    };
  });
  updateSavedOrders(next);
}

export function updateOrderInLocalSandbox(purchaseCode, patch) {
  const next = state.orders.map((order) => {
    if (order.purchaseCode !== purchaseCode) return order;
    const merged = { ...order, ...patch };
    const unlocked = merged.paymentStatus === 'paid' && merged.approvalStatus === 'approved';
    return {
      ...merged,
      items: (merged.items || []).map((it) => ({ ...it, unlocked }))
    };
  });
  updateSavedOrders(next);
}

export function deleteOrderInLocalSandbox(purchaseCode) {
  updateSavedOrders(state.orders.filter((o) => o.purchaseCode !== purchaseCode));
}

export async function submitReview({ purchaseCode, accessToken, bookId, reviewerName, rating, comment }) {
  if (isSupabaseConfigured()) {
    return supabaseRpc('submit_verified_review', {
      p_purchase_code: purchaseCode,
      p_access_token: accessToken,
      p_book_id: bookId,
      p_reviewer_name: reviewerName,
      p_rating: rating,
      p_comment: comment
    });
  }

  const order = state.orders.find(
    (o) => o.purchaseCode === purchaseCode && o.paymentStatus === 'paid' && o.approvalStatus === 'approved'
  );
  if (!order) {
    return { ok: false, error: 'Only buyers with an approved order can submit verified reviews.' };
  }
  const hasBook = (order.items || []).some((it) => String(it.bookId) === String(bookId));
  if (!hasBook) {
    return { ok: false, error: 'You can only review books from your approved order.' };
  }
  const book = state.books.find((b) => String(b.id) === String(bookId));
  addSandboxReview({
    id: `rev-${Date.now()}`,
    bookId,
    bookTitle: book?.title || 'Hatke E-book',
    reviewerName: reviewerName || order.customerName || 'Verified Reader',
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    comment,
    isVerified: true,
    isVisible: true,
    createdAt: new Date().toISOString().slice(0, 10)
  });
  return { ok: true };
}

export async function adminSignIn(email, password) {
  const normEmail = String(email || '').trim().toLowerCase();
  const expectedEmail = String(HATKE_CONFIG.adminEmail || '').trim().toLowerCase();

  if (!isSupabaseConfigured()) {
    if (normEmail !== expectedEmail || password !== HATKE_CONFIG.localAdminPasscode) {
      throw new Error('Incorrect owner email or password. Please check your credentials.');
    }
    const session = {
      mode: 'local',
      email: normEmail,
      loggedInAt: new Date().toISOString()
    };
    state.adminSession = session;
    writeJson(STORAGE_KEYS.adminSession, session);
    try {
      localStorage.setItem(STORAGE_KEYS.adminDevice, '1');
    } catch {
      // Ignore
    }
    return { ok: true, mode: 'local', session };
  }

  if (normEmail !== expectedEmail) {
    throw new Error('This account is not authorized for the admin portal.');
  }
  const url = `${HATKE_CONFIG.supabaseUrl.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: HATKE_CONFIG.supabaseAnonKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email: normEmail, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Sign-in failed. Check email and password.');
  localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(data));
  const session = { mode: 'supabase', email: normEmail, loggedInAt: new Date().toISOString(), token: data };
  state.adminSession = session;
  writeJson(STORAGE_KEYS.adminSession, session);
  return { ok: true, mode: 'supabase', session };
}

export function getSavedAdminSession() {
  const local = readJson(STORAGE_KEYS.adminSession, null);
  if (local && local.email) return local;
  try {
    const raw = localStorage.getItem(SUPABASE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  state.adminSession = null;
  localStorage.removeItem(STORAGE_KEYS.adminSession);
  localStorage.removeItem(SUPABASE_SESSION_KEY);
}
