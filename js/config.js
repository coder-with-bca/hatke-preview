// ============================================================================
// HATKE E-BOOKS — CENTRAL CONFIGURATION
// Live store settings. Empty strings are simply hidden in the UI.
// ============================================================================

export const HATKE_CONFIG = {
  brandName: 'Hatke E-books',
  tagline: 'Offbeat student guides, comics & 30-day sprints — from ₹9.',

  creators: 'Hatke E-Books',

  supportEmail: 'hatkeebooks@gmail.com',
  supportEmailLink: 'mailto:hatkeebooks@gmail.com',

  githubRepoUrl: 'https://github.com/hatkeebooks/HE',
  siteUrl: 'https://hatkeebooks.github.io/HE/',

  // No payment collection is live yet: checkout shows a clean "payments open soon" step.
  upiId: '',
  upiPayeeName: 'Hatke E-books',

  telegramSupport: '@hatkeebooks',
  telegramLink: 'https://t.me/hatkeebooks',
  instagramHandle: '@hatke_ebooks',
  instagramLink: 'https://www.instagram.com/hatke_ebooks',

  // Supabase stays empty until the project keys are added; the store runs on the local catalog.
  supabaseUrl: '',
  supabaseAnonKey: '',
  adminEmail: 'hatkeebooks@gmail.com',

  buckets: {
    covers: 'covers',
    samples: 'samples',
    privateBooks: 'ebooks-private'
  },

  bundle: {
    minBooks: 3,
    discountPercent: 25
  }
};

export function isPlaceholderValue(value) {
  const str = String(value || '').trim();
  return !str || str.includes('[PLACEHOLDER');
}

export function isSupabaseConfigured() {
  return (
    !isPlaceholderValue(HATKE_CONFIG.supabaseUrl) &&
    !isPlaceholderValue(HATKE_CONFIG.supabaseAnonKey) &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(HATKE_CONFIG.supabaseUrl.trim())
  );
}

// Nothing is pending on the storefront any more: the setup checklist lives inside the
// admin portal only, so no placeholder strip is ever shown to shoppers.
export function getPendingSetupItems() {
  return [];
}
