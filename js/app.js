// ============================================================================
// HATKE E-BOOKS — HASH-ROUTED MULTI-PAGE STOREFRONT ENTRYPOINT
// ============================================================================

import { HATKE_CONFIG } from './config.js';
import { openAdminPortalModal } from './components/admin-portal.js';
import { renderBagPage, renderSavedPage } from './components/bag.js';
import { renderBundleBanner, renderCatalog, renderCollections, setSelectedCollection } from './components/catalog.js';
import { mountChatbot } from './components/chatbot.js';
import { renderHeroDeck } from './components/hero.js';
import { renderCollectionFan, renderSaleChip, renderTrendingStrip, renderWhyBlock } from './components/home-extras.js';
import { renderLibraryPage } from './components/library.js';
import {
  bindBackdropClicks,
  closeAllOverlays,
  openBookDetailModal,
  openCheckoutModal,
  setModalNavigator
} from './components/modals.js';
import { renderOffers } from './components/offers.js';
import { openReviewModal, renderReviews } from './components/reviews.js';
import { renderSettingsPage } from './components/settings-page.js';
import { applyPrefs, getPrefs, playTap, setPref } from './services/prefs.js';
import { calculateOrderTotals, formatInr } from './services/pricing.js';
import {
  applyTheme,
  getCartBooks,
  recordSiteVisit,
  setFilter,
  state,
  subscribe,
  toggleTheme
} from './services/store.js';
import { loadStorefrontData } from './services/supabase-client.js';
import { escapeHtml } from './utils/dom.js';

const PAGES = {
  home: {
    title: 'Home',
    desc: 'Offbeat student guides, comics & 30-day sprints — from ₹9.',
    tag: 'HATKE STORE'
  },
  books: {
    title: 'Books',
    desc: 'Browse, search and filter the full Hatke shelf.',
    tag: 'CATALOGUE'
  },
  collections: {
    title: 'Collections',
    desc: 'Curated shelves grouped by subject & mood.',
    tag: 'SHELVES'
  },
  offers: {
    title: 'Offers & Reviews',
    desc: 'Pick-3 bundle savings, coupon codes & verified reader notes.',
    tag: 'DEALS'
  },
  bag: {
    title: 'Your Bag',
    desc: 'Review selected e-books, apply coupons & pay directly by UPI.',
    tag: 'CHECKOUT'
  },
  library: {
    title: 'My Library',
    desc: 'Read online, download unlocked editions & restore purchases.',
    tag: 'MY BOOKS'
  },
  saved: {
    title: 'Saved Books',
    desc: 'Books you bookmarked for later.',
    tag: 'WISHLIST'
  },
  settings: {
    title: 'Settings',
    desc: 'Themes, colours, typography, effects, sound & support.',
    tag: 'PREFERENCES'
  }
};

const HASH_ALIASES = {
  '#home': 'home',
  '#top': 'home',
  '#books': 'books',
  '#search': 'books',
  '#catalogsection': 'books',
  '#collections': 'collections',
  '#collectionssection': 'collections',
  '#offers': 'offers',
  '#offerssection': 'offers',
  '#deepoffer': 'offers',
  '#bag': 'bag',
  '#cart': 'bag',
  '#library': 'library',
  '#saved': 'saved',
  '#wishlist': 'saved',
  '#settings': 'settings'
};

let currentRoute = 'home';

function resolveRouteFromHash(hash = location.hash) {
  const clean = String(hash || '').toLowerCase().trim();
  return HASH_ALIASES[clean] || 'home';
}

export function navigateTo(routeName, { push = true } = {}) {
  const target = PAGES[routeName] ? routeName : 'home';
  const changed = target !== currentRoute;
  currentRoute = target;

  document.documentElement.setAttribute('data-ce-view', target);

  document.querySelectorAll('.page-view').forEach((sec) => {
    sec.hidden = sec.dataset.page !== target;
  });

  // Page Title Bar
  const meta = PAGES[target];
  const titleHeading = document.getElementById('pageTitleHeading');
  const titleDesc = document.getElementById('pageTitleDesc');
  const routeTag = document.getElementById('pageRouteTag');
  if (titleHeading) titleHeading.textContent = meta.title;
  if (titleDesc) titleDesc.textContent = meta.desc;
  if (routeTag) routeTag.textContent = meta.tag;

  // Highlight active route in desktop top nav and bottom taskbar
  document.querySelectorAll('[data-route-link]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.routeLink === target);
  });

  // Update URL & browser history
  const nextHash = `#${target}`;
  if (push && location.hash.toLowerCase() !== nextHash) {
    try {
      history.pushState({ hatkeRoute: target }, '', nextHash);
    } catch {
      location.hash = nextHash;
    }
  } else if (!location.hash) {
    try {
      history.replaceState({ hatkeRoute: target }, '', nextHash);
    } catch {
      // Ignore
    }
  }

  // Instant scroll to top so title bar & top of page are always visible
  try {
    const prevBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    document.documentElement.style.scrollBehavior = prevBehavior;
  } catch {
    window.scrollTo(0, 0);
  }

  if (changed) {
    recordSiteVisit(nextHash);
  }

  renderActiveRoute();
}

function syncNavCounters() {
  const cartBooks = getCartBooks();
  const totals = calculateOrderTotals(cartBooks, state.couponCode, state.couponValidation);

  const cartBadge = document.getElementById('navCartCount');
  const tbCartBadge = document.getElementById('tbCartCount');
  const wishBadge = document.getElementById('navWishCount');
  const libBadge = document.getElementById('navLibCount');
  const cartSubtotalLabel = document.getElementById('navCartSubtotal');
  const themeBtn = document.getElementById('themeToggleBtn');

  if (cartBadge) cartBadge.textContent = String(cartBooks.length);
  if (tbCartBadge) tbCartBadge.textContent = String(cartBooks.length);
  if (wishBadge) wishBadge.textContent = String(state.wishlistIds.length);
  if (libBadge) libBadge.textContent = String(state.orders.length);
  if (cartSubtotalLabel) {
    cartSubtotalLabel.textContent = cartBooks.length > 0 ? `• ${formatInr(totals.totalInr)}` : '';
  }
  if (themeBtn) {
    themeBtn.textContent = state.theme === 'ink' ? '☀ Paper' : '☾ Ink';
    themeBtn.setAttribute(
      'aria-label',
      state.theme === 'ink' ? 'Switch to Paper Light mode' : 'Switch to Ink Dark mode'
    );
  }
}

function syncBusinessSettings() {
  const s = state.settings;
  const headerBrand = document.getElementById('headerBrandName');
  const footerBrand = document.getElementById('footerBrand');
  const footerCopyBrand = document.getElementById('footerCopyrightBrand');
  const creatorsEl = document.getElementById('footerCreators');
  const emailEl = document.getElementById('footerEmail');
  const tgEl = document.getElementById('footerTelegram');
  const igEl = document.getElementById('footerInstagram');
  const ribbon = document.getElementById('promoRibbon');

  const brand = s.brandName || HATKE_CONFIG.brandName;
  if (headerBrand) headerBrand.textContent = brand.toLowerCase();
  if (footerBrand) footerBrand.textContent = brand;
  if (footerCopyBrand) footerCopyBrand.textContent = brand;
  if (creatorsEl) creatorsEl.textContent = s.creators || HATKE_CONFIG.creators;

  if (emailEl) {
    const email = s.supportEmail || HATKE_CONFIG.supportEmail;
    emailEl.textContent = email;
    emailEl.setAttribute('href', `mailto:${email}`);
  }
  if (tgEl) {
    tgEl.textContent = s.telegramSupport || HATKE_CONFIG.telegramSupport;
    tgEl.setAttribute('href', s.telegramLink || HATKE_CONFIG.telegramLink);
  }
  if (igEl) {
    igEl.textContent = s.instagramHandle || HATKE_CONFIG.instagramHandle;
    igEl.setAttribute('href', s.instagramLink || HATKE_CONFIG.instagramLink);
  }
  if (ribbon) {
    const enabled = s.themeSettings?.festiveRibbon?.enabled !== false;
    ribbon.hidden = !enabled;
  }
}

function renderActiveRoute() {
  const callbacks = {
    onOpenDetail: openBookDetailModal,
    onOpenBag: () => navigateTo('bag'),
    onBrowseBooks: () => navigateTo('books'),
    onOpenCheckout: (opts) => openCheckoutModal(opts),
    onBuyNow: (book) => openCheckoutModal({ books: [book], fromBag: false }),
    onOpenCollection: (subjectId) => {
      setSelectedCollection(subjectId);
      navigateTo('collections');
    },
    onOpenPayment: (opts) => openCheckoutModal(opts),
    onOpenReview: (opts) => openReviewModal(opts)
  };

  if (currentRoute === 'home') {
    renderHeroDeck(callbacks);
    renderTrendingStrip(callbacks);
    renderWhyBlock();
    renderCollectionFan(callbacks);
    renderSaleChip();
  } else if (currentRoute === 'books') {
    renderCatalog(callbacks);
  } else if (currentRoute === 'collections') {
    renderCollections(callbacks);
  } else if (currentRoute === 'offers') {
    renderBundleBanner(callbacks);
    renderOffers(callbacks);
    renderReviews();
  } else if (currentRoute === 'bag') {
    renderBagPage(callbacks);
  } else if (currentRoute === 'library') {
    renderLibraryPage(callbacks);
  } else if (currentRoute === 'saved') {
    renderSavedPage(callbacks);
  } else if (currentRoute === 'settings') {
    renderSettingsPage();
  }
}

function renderAll() {
  syncNavCounters();
  syncBusinessSettings();
  renderActiveRoute();
}

function setupPwaInstall() {
  let deferredPrompt = null;
  const banner = document.getElementById('pwaInstallBanner');
  const btn = document.getElementById('pwaInstallBtn');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (banner) banner.hidden = false;
  });

  btn?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    if (banner) banner.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (banner) banner.hidden = true;
  });
}

function setupFooterTerms() {
  const btn = document.getElementById('footerTermsBtn');
  const box = document.getElementById('footerTermsText');
  if (!btn || !box) return;
  btn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', String(!box.hidden));
  });
}

async function init() {
  setupFooterTerms();
  applyTheme(state.theme, false);
  applyPrefs();
  bindBackdropClicks();
  setModalNavigator((r) => navigateTo(r));

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    toggleTheme();
    setPref('bgTone', getPrefs().bgTone);
  });

  document.getElementById('writeReviewBtn')?.addEventListener('click', () => openReviewModal());
  document.getElementById('closeReviewModalBtn')?.addEventListener('click', () => {
    const revOverlay = document.getElementById('reviewOverlay');
    if (revOverlay) revOverlay.hidden = true;
  });

  // Intercept route links for instant hash switching & browser history
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-route-link]');
    if (!link) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigateTo(link.dataset.routeLink);
  });

  window.addEventListener('popstate', () => {
    navigateTo(resolveRouteFromHash(location.hash), { push: false });
  });
  window.addEventListener('hashchange', () => {
    navigateTo(resolveRouteFromHash(location.hash), { push: false });
  });

  // Triple-tap the Hatke logo to open the hidden Admin Portal
  const brandLink = document.querySelector('.brand-link');
  if (brandLink) {
    let taps = 0;
    let tapTimer = null;
    brandLink.addEventListener('click', (event) => {
      taps += 1;
      clearTimeout(tapTimer);
      if (taps >= 3) {
        taps = 0;
        event.preventDefault();
        openAdminPortalModal();
        return;
      }
      tapTimer = setTimeout(() => {
        taps = 0;
      }, 700);
    });
  }

  // Tap sound when enabled in Settings
  document.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('button, .btn, .filter-pill, .seg-btn, .swatch, .hatke-bn-item, .bot-chip')) {
        playTap();
      }
    },
    { passive: true }
  );

  // Search & Sort controls on Books page
  const searchInput = document.getElementById('catalogSearchInput');
  searchInput?.addEventListener('input', (e) => {
    setFilter({ search: e.target.value || '' });
  });

  document.getElementById('catalogSortSelect')?.addEventListener('change', (e) => {
    setFilter({ sort: e.target.value });
  });

  // Keyboard "/" shortcut focuses catalog search (switches to Books if needed)
  window.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      document.activeElement?.tagName !== 'INPUT' &&
      document.activeElement?.tagName !== 'TEXTAREA' &&
      document.activeElement?.tagName !== 'SELECT'
    ) {
      e.preventDefault();
      if (currentRoute !== 'books') navigateTo('books');
      setTimeout(() => searchInput?.focus(), 40);
    }
  });

  window.addEventListener('hatke:open-review', (e) => {
    closeAllOverlays();
    openReviewModal(e.detail || {});
  });

  mountChatbot({ onNavigate: (r) => navigateTo(r) });
  setupPwaInstall();

  subscribe((_st, reason) => {
    if (reason === 'theme') {
      syncNavCounters();
      applyPrefs();
      if (currentRoute === 'settings') renderSettingsPage();
      return;
    }
    renderAll();
  });

  await loadStorefrontData();

  const initialRoute = resolveRouteFromHash(location.hash);
  navigateTo(initialRoute, { push: false });
  recordSiteVisit(`#${initialRoute}`);
  syncNavCounters();
  syncBusinessSettings();

  const urlParams = new URLSearchParams(location.search);
  const bookParam = urlParams.get('book');
  if (bookParam) {
    openBookDetailModal(bookParam);
  }
  if (urlParams.get('bot') === '1') {
    window.dispatchEvent(new CustomEvent('hatke:open-bot'));
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => undefined);
  });
}

function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', document.documentElement.dataset.theme === 'ink' ? '#12100E' : '#FAF6EE');
  }
}
syncThemeColor();
new MutationObserver(syncThemeColor).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme']
});

init().catch((err) => {
  console.error('Failed to boot Hatke E-books storefront:', err);
  const main = document.getElementById('appMain');
  if (main) {
    main.innerHTML = `<div class="container" style="padding:36px 20px;"><div class="empty-state"><h3>Startup Error</h3><p>${escapeHtml(err.message)}</p></div></div>`;
  }
});
