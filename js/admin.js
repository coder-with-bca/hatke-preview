// ============================================================================
// HATKE E-BOOKS — STANDALONE ADMIN PORTAL ENTRYPOINT
// ============================================================================

import { mountStandaloneAdmin } from './components/admin-portal.js';
import { applyPrefs } from './services/prefs.js';
import { applyTheme, state, toggleTheme } from './services/store.js';
import { loadStorefrontData } from './services/supabase-client.js';

async function initAdmin() {
  applyTheme(state.theme, false);
  applyPrefs();
  await loadStorefrontData();

  const themeBtn = document.getElementById('adminThemeBtn');
  if (themeBtn) {
    themeBtn.textContent = state.theme === 'ink' ? '☀ Paper' : '☾ Ink';
    themeBtn.addEventListener('click', () => {
      toggleTheme();
      themeBtn.textContent = state.theme === 'ink' ? '☀ Paper' : '☾ Ink';
    });
  }

  const root = document.getElementById('adminStandaloneRoot');
  if (root) {
    mountStandaloneAdmin(root);
  }
}

initAdmin().catch((err) => console.error('Admin init error:', err));
