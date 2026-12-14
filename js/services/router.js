// ============================================================================
// HATKE E-BOOKS — PAGE ROUTER
// One screen per page (Home, Books, Collections, Offers, Bag, Library,
// Saved, Settings). Each has its own URL hash, its own scroll position and
// works with the browser back button, exactly like the Crazy E-book store.
// ============================================================================

export const VIEWS = ['home', 'books', 'collections', 'offers', 'bag', 'library', 'wishlist', 'settings'];

const HASH_TO_VIEW = {
  '': 'home',
  '#': 'home',
  '#home': 'home',
  '#top': 'home',
  '#books': 'books',
  '#catalog': 'books',
  '#search': 'books',
  '#collections': 'collections',
  '#offers': 'offers',
  '#reviews': 'offers',
  '#bag': 'bag',
  '#cart': 'bag',
  '#library': 'library',
  '#wishlist': 'wishlist',
  '#saved': 'wishlist',
  '#settings': 'settings'
};

const TITLES = {
  home: 'Hatke E-books | Offbeat Student E-Books, Comics & 30-Day Plans',
  books: 'Books · Hatke E-books',
  collections: 'Collections · Hatke E-books',
  offers: 'Offers & Coupons · Hatke E-books',
  bag: 'Your Bag · Hatke E-books',
  library: 'My Library · Hatke E-books',
  wishlist: 'Saved Books · Hatke E-books',
  settings: 'Settings · Hatke E-books'
};

let current = null;
let booted = false;

export function currentView() {
  return current || 'home';
}

export function viewFromHash(hash) {
  return HASH_TO_VIEW[hash] || 'home';
}

export function navigate(view, opts = {}) {
  if (!VIEWS.includes(view)) view = 'home';
  const changed = view !== current;
  current = view;

  document.querySelectorAll('[data-page]').forEach((page) => {
    page.hidden = page.dataset.page !== view;
  });
  document.documentElement.dataset.view = view;

  document.querySelectorAll('[data-nav-view]').forEach((item) => {
    const on = item.dataset.navView === view;
    item.classList.toggle('is-active', on);
    if (on) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });

  document.title = TITLES[view] || TITLES.home;

  if (opts.push !== false) {
    try {
      history.pushState({ hatkeView: view }, '', '#' + view);
    } catch (e) {
      /* file:// or sandboxed history is not worth breaking a page over */
    }
  }

  if (changed && opts.scroll !== false) {
    try {
      const prev = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      document.documentElement.style.scrollBehavior = prev;
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  window.dispatchEvent(new CustomEvent('hatke:view', { detail: { view, changed } }));
}

export function initRouter() {
  if (booted) return;
  booted = true;

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-nav-view]');
    if (!trigger) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(trigger.dataset.navView);
  });

  // Any leftover in-page link that points at a known page hash.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented) return;
    const hash = link.getAttribute('href');
    if (!HASH_TO_VIEW[hash]) return;
    event.preventDefault();
    navigate(HASH_TO_VIEW[hash]);
  });

  window.addEventListener('popstate', () => {
    navigate(viewFromHash(location.hash), { push: false });
  });
  window.addEventListener('hashchange', () => {
    const next = viewFromHash(location.hash);
    if (next !== current) navigate(next, { push: false });
  });

  const start = viewFromHash(location.hash);
  try {
    history.replaceState({ hatkeView: start }, '', '#' + start);
  } catch (e) {
    /* ignore */
  }
  navigate(start, { push: false, scroll: false });
}
