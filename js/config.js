// ============================================================================
// HATKE E-BOOKS — CENTRAL CONFIGURATION
// ============================================================================

export const HATKE_CONFIG = {
  brandName: 'Hatke E-books',
  tagline: 'Offbeat student guides, comics & 30-day sprints — from ₹9.',
  heroTitle: "Study guides & comics that don't put you to sleep.",
  creators: 'Hatke E-Books',

  supportEmail: 'hatkeebooks@gmail.com',
  supportEmailLink: 'mailto:hatkeebooks@gmail.com',

  githubRepoUrl: 'https://github.com/hatkeebooks/HE',
  siteUrl: 'https://hatkeebooks.github.io/HE/',

  upiId: 'hatkeebooks@upi',
  upiPayeeName: 'Hatke E-books',

  telegramSupport: '@hatkeebooks',
  telegramLink: 'https://t.me/hatkeebooks',
  instagramHandle: '@hatke_ebooks',
  instagramLink: 'https://www.instagram.com/hatke_ebooks',
  youtubeLink: 'https://www.youtube.com/@hatkeebooks',

  supabaseUrl: '',
  supabaseAnonKey: '',
  adminEmail: 'hatkeebooks@gmail.com',
  localAdminPasscode: 'hatke@2026',

  defaultTheme: 'paper', // 'paper' | 'ink'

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

export function isSupabaseConfigured() {
  const url = String(HATKE_CONFIG.supabaseUrl || '').trim();
  const key = String(HATKE_CONFIG.supabaseAnonKey || '').trim();
  return Boolean(url && key && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url));
}
