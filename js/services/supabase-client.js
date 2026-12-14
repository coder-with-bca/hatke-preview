// ============================================================================
// HATKE E-BOOKS — SUPABASE ADAPTER WITH GRACEFUL LOCAL PREVIEW FALLBACK
// Uses direct Supabase REST/RPC calls when configured; otherwise runs locally.
// ============================================================================

import { HATKE_CONFIG, isSupabaseConfigured } from '../config.js';
import { SAMPLE_BOOKS, SAMPLE_REVIEWS } from '../data/sample-catalog.js';
import { validateLocalCoupon } from './pricing.js';
import {
  addSandboxReview,
  loadSandboxBooksFallback,
  loadSandboxReviews,
  saveOrderToken,
  state,
  updateSavedOrders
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
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateLocalOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HTK-${y}${m}${d}-${suffix}`;
}

export async function loadStorefrontData() {
  if (!isSupabaseConfigured()) {
    state.mode = 'preview';
    state.settings = { ...HATKE_CONFIG };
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
        ...HATKE_CONFIG,
        brandName: settings.brand_name || HATKE_CONFIG.brandName,
        creators: settings.creators || HATKE_CONFIG.creators,
        upiId: settings.upi_id || HATKE_CONFIG.upiId,
        upiPayeeName: settings.upi_payee_name || HATKE_CONFIG.upiPayeeName,
        supportEmail: settings.support_email || HATKE_CONFIG.supportEmail,
        telegramSupport: settings.telegram_handle || HATKE_CONFIG.telegramSupport,
        instagramHandle: settings.instagram_handle || HATKE_CONFIG.instagramHandle
      };
    }

    state.books = (booksRows || []).map((row) => ({
      id: row.id,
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
      isFeatured: Boolean(row.is_featured),
      isSamplePlaceholder: false
    }));

    state.reviews = (reviewRows || []).map((r) => ({
      id: r.id,
      bookId: r.book_id,
      bookTitle: state.books.find((b) => b.id === r.book_id)?.title || 'Hatke E-book',
      reviewerName: r.reviewer_name,
      rating: r.rating,
      comment: r.comment,
      isVerified: Boolean(r.is_verified),
      createdAt: (r.created_at || '').slice(0, 10)
    }));

    state.mode = 'supabase';
    return { mode: 'supabase' };
  } catch (err) {
    console.warn('Supabase fetch failed; falling back to local preview catalog.', err);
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

export async function createOrder({ books, customerName, whatsapp, telegram, couponCode, totals }) {
  const accessToken = generateAccessToken();

  if (isSupabaseConfigured()) {
    const res = await supabaseRpc('create_cart_order', {
      p_book_ids: books.map((b) => b.id),
      p_customer_name: customerName,
      p_whatsapp: whatsapp,
      p_telegram: telegram,
      p_coupon_code: couponCode || null,
      p_access_token: accessToken
    });

    const record = {
      purchaseCode: res.purchase_code,
      accessToken,
      customerName,
      whatsapp,
      telegram,
      totalInr: res.total_inr,
      paymentStatus: res.payment_status,
      approvalStatus: res.approval_status,
      deliveryStatus: 'pending',
      createdAt: new Date().toISOString(),
      items: books.map((b) => ({
        bookId: b.id,
        bookTitle: b.title,
        language: b.language,
        unitPriceInr: b.priceInr,
        unlocked: false
      }))
    };
    saveOrderToken(record);
    return record;
  }

  // Local Preview Sandbox Order
  const record = {
    purchaseCode: generateLocalOrderCode(),
    accessToken,
    customerName,
    whatsapp,
    telegram,
    subtotalInr: totals.subtotalInr,
    bundleDiscountInr: totals.bundleDiscountInr,
    couponDiscountInr: totals.couponDiscountInr,
    totalInr: totals.totalInr,
    paymentStatus: 'pending',
    approvalStatus: 'pending',
    deliveryStatus: 'pending',
    createdAt: new Date().toISOString(),
    items: books.map((b) => ({
      bookId: b.id,
      bookTitle: b.title,
      language: b.language,
      unitPriceInr: b.priceInr,
      unlocked: false
    }))
  };
  saveOrderToken(record);
  return record;
}

export async function refreshOrderStatus(purchaseCode, accessToken) {
  if (!isSupabaseConfigured()) {
    const found = state.orders.find(
      (o) => o.purchaseCode === purchaseCode && (!accessToken || o.accessToken === accessToken)
    );
    return found || null;
  }

  const res = await supabaseRpc('restore_my_library', {
    p_purchase_code: purchaseCode,
    p_access_token: accessToken
  });
  if (!res?.found) return null;

  const updated = {
    purchaseCode: res.purchase_code,
    accessToken,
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

export function approveOrderInLocalSandbox(purchaseCode) {
  const next = state.orders.map((order) => {
    if (order.purchaseCode !== purchaseCode) return order;
    return {
      ...order,
      paymentStatus: 'paid',
      approvalStatus: 'approved',
      items: (order.items || []).map((it) => ({ ...it, unlocked: true }))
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
    return { ok: false, error: 'Only approved orders can submit verified reviews.' };
  }
  const book = state.books.find((b) => b.id === bookId);
  addSandboxReview({
    id: `rev-${Date.now()}`,
    bookId,
    bookTitle: book?.title || 'Hatke E-book',
    reviewerName,
    rating: Number(rating),
    comment,
    isVerified: true,
    createdAt: new Date().toISOString().slice(0, 10)
  });
  return { ok: true };
}

export async function adminSignIn(email, password) {
  if (!isSupabaseConfigured()) {
    return { ok: true, mode: 'sandbox', email };
  }
  const url = `${HATKE_CONFIG.supabaseUrl.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: HATKE_CONFIG.supabaseAnonKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Admin sign-in failed');
  localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(data));
  return { ok: true, mode: 'supabase', session: data };
}

export function getSavedAdminSession() {
  try {
    const raw = localStorage.getItem(SUPABASE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  localStorage.removeItem(SUPABASE_SESSION_KEY);
}
