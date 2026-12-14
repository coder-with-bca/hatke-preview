// ============================================================================
// HATKE E-BOOKS — STOREFRONT ENTRYPOINT
// ============================================================================

import { getPendingSetupItems, isPlaceholderValue } from './config.js';
import { renderBundleBanner, renderCatalog, renderCollections } from './components/catalog.js';
import { renderHeroDeck } from './components/hero.js';
import { renderOffers } from './components/offers.js';
import { mountChatbot } from './components/chatbot.js';
import { applyPrefs, playTap } from './services/prefs.js';
import {
  bindBackdropClicks,
  closeAllOverlays,
  openBookDetailModal,
  openCartDrawer,
  openLibraryModal,
  openSettingsModal,
  openWishlistDrawer
} from './components/modals.js';
import { openReviewModal, renderReviews } from './components/reviews.js';
import { formatInr, calculateOrderTotals } from './services/pricing.js';
import { applyTheme, getCartBooks, setFilter, state, subscribe, toggleTheme } from './services/store.js';
import { loadStorefrontData } from './services/supabase-client.js';
import { escapeHtml } from './utils/dom.js';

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
    themeBtn.setAttribute('aria-label', state.theme === 'ink' ? 'Switch to Paper Light mode' : 'Switch to Ink Dark mode');
  }
}

function renderDynamicPlaceholders() {
  const creatorsEl = document.getElementById('footerCreators');
  const emailEl = document.getElementById('footerEmail');
  const tgEl = document.getElementById('footerTelegram');
  const igEl = document.getElementById('footerInstagram');
  const stripEl = document.getElementById('placeholderNoticeStrip');

  if (creatorsEl) creatorsEl.textContent = state.settings.creators;
  if (emailEl) emailEl.textContent = state.settings.supportEmail;
  if (tgEl) tgEl.textContent = state.settings.telegramSupport;
  if (igEl) igEl.textContent = state.settings.instagramHandle;

  if (stripEl) {
    stripEl.hidden = true;
    stripEl.innerHTML = '';
  }
}

function renderAll() {
  const callbacks = {
    onOpenDetail: openBookDetailModal,
    onOpenCart: openCartDrawer
  };
  renderHeroDeck(callbacks);
  renderCollections();
  renderBundleBanner({ onOpenCart: openCartDrawer });
  renderCatalog(callbacks);
  renderOffers({ onOpenCart: openCartDrawer });
  renderReviews();
  syncNavCounters();
  renderDynamicPlaceholders();
}

async function init() {
  applyTheme(state.theme);
  bindBackdropClicks();

  // Header & utility triggers
  document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);
  document.getElementById('openCartBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('openWishlistBtn')?.addEventListener('click', openWishlistDrawer);
  document.getElementById('openLibraryBtn')?.addEventListener('click', openLibraryModal);

  // Bottom taskbar triggers & active state
  const setTaskbarActive = (key) => {
    document.querySelectorAll('#hatkeBottomNav .hatke-bn-item').forEach((item) => {
      const match = item.dataset.bnTarget === key || item.dataset.bnAction === key;
      item.classList.toggle('is-active', match);
    });
  };

  document.querySelectorAll('#hatkeBottomNav [data-bn-target]').forEach((link) => {
    link.addEventListener('click', () => setTaskbarActive(link.dataset.bnTarget));
  });
  document.getElementById('tbCartBtn')?.addEventListener('click', () => {
    setTaskbarActive('cart');
    openCartDrawer();
  });
  document.getElementById('tbLibraryBtn')?.addEventListener('click', () => {
    setTaskbarActive('library');
    openLibraryModal();
  });
  document.getElementById('tbSettingsBtn')?.addEventListener('click', () => {
    setTaskbarActive('settings');
    openSettingsModal();
  });

  // Scroll-spy for section links on the bottom taskbar
  const spyIds = ['top', 'collectionsSection', 'offersSection', 'catalogSection', 'reviewsSection'];
  let spyTick = false;
  window.addEventListener('scroll', () => {
    if (spyTick) return;
    spyTick = true;
    requestAnimationFrame(() => {
      spyTick = false;
      const anchorY = window.scrollY + window.innerHeight * 0.35;
      let current = 'top';
      for (const id of spyIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= anchorY) current = id;
      }
      setTaskbarActive(current);
    });
  }, { passive: true });
  document.getElementById('navLibraryLink')?.addEventListener('click', (e) => {
    e.preventDefault();
    openLibraryModal();
  });
  document.getElementById('writeReviewBtn')?.addEventListener('click', () => openReviewModal());

  // Ask Hatke Bot (button, nav item and any [data-open-bot] trigger)
  mountChatbot();
  applyPrefs();

  // Triple-tap the Hatke logo to open the admin portal, exactly like the Crazy E-book store.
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
        window.location.href = 'admin.html';
        return;
      }
      tapTimer = setTimeout(() => {
        taps = 0;
      }, 700);
    });
  }

  // Soft paper tap when sound is enabled in Settings.
  document.addEventListener('click', (event) => {
    if (event.target.closest('button, .btn, .filter-pill, .seg-btn, .swatch, .hatke-bn-item, .bot-chip')) {
      playTap();
    }
  }, { passive: true });
  document.getElementById('closeReviewModalBtn')?.addEventListener('click', () => {
    const revOverlay = document.getElementById('reviewOverlay');
    if (revOverlay) revOverlay.hidden = true;
  });

  // Search & Sort controls
  const searchInput = document.getElementById('catalogSearchInput');
  searchInput?.addEventListener('input', (e) => {
    setFilter({ search: e.target.value || '' });
  });

  document.getElementById('catalogSortSelect')?.addEventListener('change', (e) => {
    setFilter({ sort: e.target.value });
  });

  // Keyboard "/" shortcut focuses catalog search
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      searchInput?.focus();
    }
  });

  window.addEventListener('hatke:open-review', (e) => {
    closeAllOverlays();
    openReviewModal(e.detail || {});
  });

  subscribe((_st, reason) => {
    if (reason === 'theme') {
      syncNavCounters();
      return;
    }
    renderAll();
  });

  await loadStorefrontData();
  renderAll();

  if (location.hash === '#library') {
    openLibraryModal();
  }
  if (location.hash === '#settings') {
    openSettingsModal();
  }
  if (new URLSearchParams(location.search).get('bot') === '1') {
    window.dispatchEvent(new CustomEvent('hatke:open-bot'));
  }
}

// PWA: register the offline shell and keep the browser chrome colour in sync.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {
      /* offline shell is a bonus, never a blocker */
    });
  });
}

function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', document.documentElement.dataset.theme === 'ink' ? '#12100E' : '#FAF6EE');
}
syncThemeColor();
new MutationObserver(syncThemeColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

init().catch((err) => {
  console.error('Failed to boot Hatke E-books storefront:', err);
  const grid = document.getElementById('bookGrid');
  if (grid) {
    grid.innerHTML = `<div class="empty-state"><h3>Startup Error</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
});
