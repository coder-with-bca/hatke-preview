// ============================================================================
// HATKE E-BOOKS — CENTRAL REACTIVE STATE STORE & PERSISTENCE
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { SAMPLE_BOOKS, SAMPLE_COUPONS, SAMPLE_REVIEWS } from '../data/sample-catalog.js';

export const STORAGE_KEYS = {
  theme: 'hatke-theme-v1',
  cart: 'hatke-cart-v1',
  wishlist: 'hatke-wishlist-v1',
  orders: 'hatke-orders-v1',
  reviews: 'hatke-sandbox-reviews-v1',
  catalogOverrides: 'hatke-sandbox-books-v1',
  coupons: 'hatke-coupons-v1',
  siteConfig: 'hatke-site-config-v1',
  adminSession: 'hatke-admin-session-v1',
  adminDevice: 'hatke-admin-device',
  visits: 'hatke-visits-v1',
  visitSession: 'hatke-visit-session-v1',
  customerDetails: 'hatke-customer-details-v1',
  callRequests: 'hatke-call-requests-v1'
};

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in private mode
  }
}

function resolveInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'ink' || saved === 'paper') return saved;
    const cfg = readJson(STORAGE_KEYS.siteConfig, null);
    if (cfg?.defaultTheme === 'ink' || cfg?.defaultTheme === 'paper') return cfg.defaultTheme;
  } catch {
    // Ignore
  }
  return HATKE_CONFIG.defaultTheme === 'ink' ? 'ink' : 'paper';
}

function loadMergedSettings() {
  const saved = readJson(STORAGE_KEYS.siteConfig, null);
  return {
    ...HATKE_CONFIG,
    ...(saved && typeof saved === 'object' ? saved : {}),
    bundle: { ...HATKE_CONFIG.bundle }
  };
}

const listeners = new Set();

export const state = {
  mode: 'preview',
  theme: resolveInitialTheme(),
  settings: loadMergedSettings(),
  books: [],
  reviews: [],
  coupons: readJson(STORAGE_KEYS.coupons, null) || [...SAMPLE_COUPONS],
  filters: {
    search: '',
    category: 'all',
    language: 'all',
    sort: 'featured'
  },
  cartIds: readJson(STORAGE_KEYS.cart, []),
  wishlistIds: readJson(STORAGE_KEYS.wishlist, []),
  orders: readJson(STORAGE_KEYS.orders, []),
  couponCode: '',
  couponValidation: null,
  heroIndex: 0,
  adminSession: readJson(STORAGE_KEYS.adminSession, null)
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(reason = 'update') {
  for (const fn of listeners) fn(state, reason);
}

export function applyTheme(theme, persist = true) {
  const next = theme === 'ink' ? 'ink' : 'paper';
  state.theme = next;
  document.documentElement.dataset.theme = next;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore
    }
  }
  notify('theme');
}

export function toggleTheme() {
  applyTheme(state.theme === 'paper' ? 'ink' : 'paper', true);
}

export function isBookAvailable(book) {
  return Boolean(book && book.status !== 'inactive');
}

export function getActiveBooks() {
  return state.books.filter(isBookAvailable);
}

export function getBookById(bookId) {
  return state.books.find((b) => String(b.id) === String(bookId)) || null;
}

export function getBookRatingStats(bookId) {
  const book = getBookById(bookId);
  const baseRating = Number(book?.rating) || 4.8;
  const baseCount = Number(book?.reviewCount) || 0;
  const matching = (state.reviews || []).filter(
    (r) => String(r.bookId) === String(bookId) && r.isVisible !== false
  );
  if (matching.length === 0) {
    return {
      rating: Number(baseRating.toFixed(1)),
      reviewCount: baseCount
    };
  }
  const sumNew = matching.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
  const totalCount = baseCount + matching.length;
  const weighted = (baseRating * baseCount + sumNew) / Math.max(1, totalCount);
  return {
    rating: Number(weighted.toFixed(1)),
    reviewCount: totalCount
  };
}

export function getCartBooks() {
  return state.cartIds
    .map((id) => getBookById(id))
    .filter((b) => b && isBookAvailable(b));
}

export function getWishlistBooks() {
  return state.wishlistIds
    .map((id) => getBookById(id))
    .filter((b) => b && isBookAvailable(b));
}

export function addToCart(bookId) {
  const book = getBookById(bookId);
  if (!isBookAvailable(book)) return false;
  if (!state.cartIds.some((id) => String(id) === String(bookId))) {
    state.cartIds = [...state.cartIds, bookId];
    writeJson(STORAGE_KEYS.cart, state.cartIds);
    notify('cart');
    return true;
  }
  return false;
}

export function removeFromCart(bookId) {
  state.cartIds = state.cartIds.filter((id) => String(id) !== String(bookId));
  writeJson(STORAGE_KEYS.cart, state.cartIds);
  notify('cart');
}

export function restoreCartIds(ids) {
  state.cartIds = Array.isArray(ids) ? [...ids] : [];
  writeJson(STORAGE_KEYS.cart, state.cartIds);
  notify('cart');
}

export function clearCart() {
  state.cartIds = [];
  state.couponCode = '';
  state.couponValidation = null;
  writeJson(STORAGE_KEYS.cart, state.cartIds);
  notify('cart');
}

export function toggleWishlist(bookId) {
  const exists = state.wishlistIds.some((id) => String(id) === String(bookId));
  state.wishlistIds = exists
    ? state.wishlistIds.filter((id) => String(id) !== String(bookId))
    : [...state.wishlistIds, bookId];
  writeJson(STORAGE_KEYS.wishlist, state.wishlistIds);
  notify('wishlist');
  return !exists;
}

export function saveOrderToken(orderRecord) {
  const withoutDup = state.orders.filter((o) => o.purchaseCode !== orderRecord.purchaseCode);
  state.orders = [orderRecord, ...withoutDup];
  writeJson(STORAGE_KEYS.orders, state.orders);
  notify('orders');
}

export function updateSavedOrders(ordersList) {
  state.orders = ordersList;
  writeJson(STORAGE_KEYS.orders, state.orders);
  notify('orders');
}

export function loadSandboxBooksFallback(defaultBooks = SAMPLE_BOOKS) {
  const saved = readJson(STORAGE_KEYS.catalogOverrides, null);
  return Array.isArray(saved) ? saved : defaultBooks;
}

export function saveSandboxBooks(books) {
  writeJson(STORAGE_KEYS.catalogOverrides, books);
  state.books = books;
  // Prune deleted or inactive books from cart & wishlist
  const validIds = new Set(books.filter(isBookAvailable).map((b) => String(b.id)));
  const nextCart = state.cartIds.filter((id) => validIds.has(String(id)));
  const nextWish = state.wishlistIds.filter((id) => validIds.has(String(id)));
  if (nextCart.length !== state.cartIds.length) {
    state.cartIds = nextCart;
    writeJson(STORAGE_KEYS.cart, nextCart);
  }
  if (nextWish.length !== state.wishlistIds.length) {
    state.wishlistIds = nextWish;
    writeJson(STORAGE_KEYS.wishlist, nextWish);
  }
  notify('catalog');
}

export function loadSandboxReviews(defaultReviews = SAMPLE_REVIEWS) {
  const saved = readJson(STORAGE_KEYS.reviews, null);
  return Array.isArray(saved) ? saved : defaultReviews;
}

export function saveAllReviews(reviews) {
  state.reviews = reviews;
  writeJson(STORAGE_KEYS.reviews, reviews);
  notify('reviews');
}

export function addSandboxReview(review) {
  const next = [{ isVisible: true, ...review }, ...state.reviews];
  saveAllReviews(next);
}

export function loadCoupons() {
  const saved = readJson(STORAGE_KEYS.coupons, null);
  state.coupons = Array.isArray(saved) ? saved : [...SAMPLE_COUPONS];
  return state.coupons;
}

export function saveCoupons(coupons) {
  state.coupons = coupons;
  writeJson(STORAGE_KEYS.coupons, coupons);
  notify('coupons');
}

export function incrementCouponUsage(code) {
  const target = String(code || '').trim().toUpperCase();
  if (!target) return;
  const next = state.coupons.map((c) =>
    String(c.code || '').trim().toUpperCase() === target
      ? { ...c, usedCount: (Number(c.usedCount) || 0) + 1 }
      : c
  );
  saveCoupons(next);
}

export function saveSiteSettings(patch) {
  const merged = {
    ...state.settings,
    ...patch
  };
  // Keep link helpers synchronized with handle/url edits
  if (patch.supportEmail != null) {
    merged.supportEmailLink = patch.supportEmail ? `mailto:${patch.supportEmail}` : '';
  }
  if (patch.telegramLink != null) {
    const m = String(patch.telegramLink).match(/t\.me\/([A-Za-z0-9_]+)/i);
    merged.telegramSupport = m ? `@${m[1]}` : patch.telegramLink;
  }
  if (patch.instagramLink != null) {
    const m = String(patch.instagramLink).match(/instagram\.com\/([A-Za-z0-9._]+)/i);
    merged.instagramHandle = m ? `@${m[1]}` : patch.instagramLink;
  }
  state.settings = merged;
  writeJson(STORAGE_KEYS.siteConfig, merged);

  if (patch.defaultTheme === 'paper' || patch.defaultTheme === 'ink') {
    const visitorPicked = localStorage.getItem(STORAGE_KEYS.theme);
    if (visitorPicked !== 'paper' && visitorPicked !== 'ink') {
      applyTheme(patch.defaultTheme, false);
    }
  }
  notify('settings');
  return merged;
}

export function setFilter(patch) {
  state.filters = { ...state.filters, ...patch };
  notify('filters');
}

export function getFilteredBooks() {
  const { search, category, language, sort } = state.filters;
  const q = search.trim().toLowerCase();

  let list = getActiveBooks().filter((book) => {
    if (category !== 'all' && book.category !== category) return false;
    if (language !== 'all') {
      if (language === 'bilingual' && book.language !== 'bilingual') return false;
      if (language !== 'bilingual' && book.language !== language && book.language !== 'bilingual') return false;
    }
    if (q) {
      const hay = [
        book.title,
        book.subtitle,
        book.description,
        book.bookCode,
        book.category,
        ...(book.subjects || []),
        ...(book.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === 'price-asc') {
    list = [...list].sort((a, b) => (Number(a.priceInr) || 0) - (Number(b.priceInr) || 0));
  } else if (sort === 'price-desc') {
    list = [...list].sort((a, b) => (Number(b.priceInr) || 0) - (Number(a.priceInr) || 0));
  } else if (sort === 'rating') {
    list = [...list].sort((a, b) => getBookRatingStats(b.id).rating - getBookRatingStats(a.id).rating);
  } else {
    const featuredId = state.settings.featuredBookId;
    list = [...list].sort((a, b) => {
      if (featuredId && String(a.id) === String(featuredId)) return -1;
      if (featuredId && String(b.id) === String(featuredId)) return 1;
      return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
    });
  }

  return list;
}

// ----------------------------------------------------------------------------
// Private Analytics (IST daily browser count + latest 30 visits)
// ----------------------------------------------------------------------------
export function getIstDateString(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

export function formatIstDateTime(iso) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata'
    }).format(new Date(iso));
  } catch {
    return String(iso || '');
  }
}

function detectDeviceType() {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'Tablet';
  return /Mobi|iPhone|iPod|Android/i.test(ua) ? 'Mobile' : 'Desktop';
}

export function recordSiteVisit(page = '#home') {
  try {
    if (state.adminSession) return; // Signed-in admin sessions do not inflate visitor counts
    const today = getIstDateString();
    const analytics = readJson(STORAGE_KEYS.visits, { days: {}, total: 0, recent: [] });
    if (!analytics.days || typeof analytics.days !== 'object') analytics.days = {};
    if (!Array.isArray(analytics.recent)) analytics.recent = [];

    const session = readJson(STORAGE_KEYS.visitSession, null);
    const sameDaySession = session && session.day === today;
    if (!sameDaySession) {
      analytics.days[today] = (Number(analytics.days[today]) || 0) + 1;
      analytics.total = (Number(analytics.total) || 0) + 1;
      writeJson(STORAGE_KEYS.visitSession, { id: Math.random().toString(36).slice(2), day: today });
    }

    // Keep recent 30 visits (5-day retention)
    const fiveDaysAgo = Date.now() - 5 * 24 * 60 * 60 * 1000;
    const entry = {
      ts: new Date().toISOString(),
      page: page || location.hash || '#home',
      device: detectDeviceType()
    };
    const filtered = analytics.recent.filter((v) => new Date(v.ts).getTime() >= fiveDaysAgo);
    analytics.recent = [entry, ...filtered].slice(0, 30);
    writeJson(STORAGE_KEYS.visits, analytics);
  } catch {
    // Analytics must never interrupt browsing
  }
}

export function getVisitStats() {
  const analytics = readJson(STORAGE_KEYS.visits, { days: {}, total: 0, recent: [] });
  const today = getIstDateString();
  const days = Object.entries(analytics.days || {})
    .map(([day, visits]) => ({ day, visits: Number(visits) || 0 }))
    .sort((a, b) => b.day.localeCompare(a.day));
  const todayCount = Number(analytics.days?.[today]) || 0;
  const totalCount = days.reduce((sum, d) => sum + d.visits, 0);
  return {
    today: todayCount,
    total: Math.max(totalCount, Number(analytics.total) || 0),
    days: days.slice(0, 30),
    recent: (analytics.recent || []).slice(0, 30)
  };
}

// ----------------------------------------------------------------------------
// Reading progress & bookmarks per book
// ----------------------------------------------------------------------------
export function getReadingProgress(bookId) {
  return readJson(`hatke-progress:${bookId}`, null);
}

export function saveReadingProgress(bookId, page, total) {
  if (!bookId || !total) return;
  const pct = Math.min(100, Math.max(0, Math.round((page / total) * 100)));
  writeJson(`hatke-progress:${bookId}`, { page, total, pct, updatedAt: new Date().toISOString() });
}

export function getBookBookmarks(bookId) {
  const list = readJson(`hatke-bookmarks:${bookId}`, []);
  return Array.isArray(list) ? list : [];
}

export function saveBookBookmarks(bookId, list) {
  writeJson(`hatke-bookmarks:${bookId}`, list);
}

// ----------------------------------------------------------------------------
// Export / Import Backup Snapshot
// ----------------------------------------------------------------------------
export function exportStoreSnapshot() {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    books: state.books,
    reviews: state.reviews,
    coupons: state.coupons,
    orders: state.orders
  };
}

export function importStoreSnapshot(parsed) {
  if (!parsed || !Array.isArray(parsed.books)) {
    throw new Error('Invalid store backup JSON: missing books array.');
  }
  if (parsed.settings && typeof parsed.settings === 'object') {
    saveSiteSettings(parsed.settings);
  } else {
    // Support Crazy E-Book top-level fields too
    const patch = {};
    ['brandName', 'creators', 'upiId', 'supportEmail', 'telegramLink', 'instagramLink', 'heroTitle', 'defaultTheme', 'featuredBookId', 'themeSettings'].forEach((k) => {
      if (parsed[k] !== undefined) patch[k] = parsed[k];
    });
    if (Object.keys(patch).length) saveSiteSettings(patch);
  }
  saveSandboxBooks(parsed.books);
  if (Array.isArray(parsed.reviews)) saveAllReviews(parsed.reviews);
  if (Array.isArray(parsed.coupons)) saveCoupons(parsed.coupons);
  if (Array.isArray(parsed.orders)) updateSavedOrders(parsed.orders);
}

// Sync across browser tabs
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEYS.orders) {
    state.orders = readJson(STORAGE_KEYS.orders, []);
    notify('orders');
  } else if (event.key === STORAGE_KEYS.catalogOverrides) {
    state.books = loadSandboxBooksFallback(SAMPLE_BOOKS);
    notify('catalog');
  } else if (event.key === STORAGE_KEYS.reviews) {
    state.reviews = loadSandboxReviews(SAMPLE_REVIEWS);
    notify('reviews');
  } else if (event.key === STORAGE_KEYS.coupons) {
    loadCoupons();
    notify('coupons');
  } else if (event.key === STORAGE_KEYS.siteConfig) {
    state.settings = loadMergedSettings();
    notify('settings');
  } else if (event.key === STORAGE_KEYS.theme) {
    applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || 'paper', false);
  }
});
