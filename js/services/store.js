// ============================================================================
// HATKE E-BOOKS — CENTRAL REACTIVE STATE STORE
// Manages theme, filters, cart, wishlist, saved library orders & subscriptions.
// ============================================================================

import { HATKE_CONFIG } from '../config.js';

const STORAGE_KEYS = {
  theme: 'hatke-theme-v1',
  cart: 'hatke-cart-v1',
  wishlist: 'hatke-wishlist-v1',
  orders: 'hatke-orders-v1',
  reviews: 'hatke-sandbox-reviews-v1',
  catalogOverrides: 'hatke-sandbox-books-v1'
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in private mode
  }
}

const listeners = new Set();

export const state = {
  mode: 'preview', // 'preview' | 'supabase'
  theme: localStorage.getItem(STORAGE_KEYS.theme) === 'ink' ? 'ink' : 'paper',
  settings: { ...HATKE_CONFIG },
  books: [],
  reviews: [],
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
  heroIndex: 0
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(reason = 'update') {
  for (const fn of listeners) fn(state, reason);
}

export function applyTheme(theme) {
  const next = theme === 'ink' ? 'ink' : 'paper';
  state.theme = next;
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(STORAGE_KEYS.theme, next);
  } catch {
    // Ignore storage error
  }
  notify('theme');
}

export function toggleTheme() {
  applyTheme(state.theme === 'paper' ? 'ink' : 'paper');
}

export function getBookById(bookId) {
  return state.books.find((b) => b.id === bookId) || null;
}

export function getCartBooks() {
  return state.cartIds.map((id) => getBookById(id)).filter(Boolean);
}

export function getWishlistBooks() {
  return state.wishlistIds.map((id) => getBookById(id)).filter(Boolean);
}

export function addToCart(bookId) {
  if (!getBookById(bookId)) return false;
  if (!state.cartIds.includes(bookId)) {
    state.cartIds = [...state.cartIds, bookId];
    writeJson(STORAGE_KEYS.cart, state.cartIds);
    notify('cart');
    return true;
  }
  return false;
}

export function removeFromCart(bookId) {
  state.cartIds = state.cartIds.filter((id) => id !== bookId);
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
  const exists = state.wishlistIds.includes(bookId);
  state.wishlistIds = exists
    ? state.wishlistIds.filter((id) => id !== bookId)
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

export function loadSandboxBooksFallback(defaultBooks) {
  const saved = readJson(STORAGE_KEYS.catalogOverrides, null);
  return Array.isArray(saved) && saved.length > 0 ? saved : defaultBooks;
}

export function saveSandboxBooks(books) {
  writeJson(STORAGE_KEYS.catalogOverrides, books);
  state.books = books;
  notify('catalog');
}

export function loadSandboxReviews(defaultReviews) {
  const saved = readJson(STORAGE_KEYS.reviews, null);
  return Array.isArray(saved) && saved.length > 0 ? saved : defaultReviews;
}

export function addSandboxReview(review) {
  const next = [review, ...state.reviews];
  state.reviews = next;
  writeJson(STORAGE_KEYS.reviews, next);
  notify('reviews');
}

export function setFilter(patch) {
  state.filters = { ...state.filters, ...patch };
  notify('filters');
}

export function getFilteredBooks() {
  const { search, category, language, sort } = state.filters;
  const q = search.trim().toLowerCase();

  let list = state.books.filter((book) => {
    if (category !== 'all' && book.category !== category) return false;
    if (language !== 'all') {
      if (language === 'bilingual' && book.language !== 'bilingual') return false;
      if (language !== 'bilingual' && book.language !== language && book.language !== 'bilingual') return false;
    }
    if (q) {
      const hay = [book.title, book.subtitle, book.description, ...(book.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === 'price-asc') {
    list = [...list].sort((a, b) => a.priceInr - b.priceInr);
  } else if (sort === 'price-desc') {
    list = [...list].sort((a, b) => b.priceInr - a.priceInr);
  } else if (sort === 'rating') {
    list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else {
    list = [...list].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
  }

  return list;
}

// Keep orders synced across browser tabs (e.g. approving in Admin tab unlocks Storefront tab)
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEYS.orders) {
    state.orders = readJson(STORAGE_KEYS.orders, []);
    notify('orders');
  } else if (event.key === STORAGE_KEYS.theme) {
    applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || 'paper');
  }
});
