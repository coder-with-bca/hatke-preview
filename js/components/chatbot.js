// ============================================================================
// HATKE E-BOOKS — ASK HATKE BOT
// A small, fast store assistant: answers from the live catalog, bundle rules,
// coupon codes and support links. No network calls, no keys.
// ============================================================================

import { openBookDetailModal, openCartDrawer, openLibraryModal } from './modals.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { getCartBooks, getFilteredBooks, setFilter, state } from '../services/store.js';
import { escapeHtml } from '../utils/dom.js';
import { HATKE_CONFIG } from '../config.js';

const CHIPS = ['₹9 books', 'Pick-3 bundle', 'Hindi editions', 'Coupons', 'How to buy', 'Restore purchase', 'Contact'];

let booted = false;
let messages = [];

function bookRow(book) {
  return `
    <div class="bot-book-row">
      <div style="min-width:0;">
        <div class="bot-book-title">${escapeHtml(book.title)}</div>
        <div class="bot-book-meta">${formatInr(book.priceInr)} • ${escapeHtml(book.language === 'hi' ? 'Hindi' : book.language === 'bilingual' ? 'HI + EN' : 'English')} • ${book.pageCount || 32}p</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button type="button" class="btn btn-sm" data-bot-book="${escapeHtml(book.id)}">Details</button>
        <a class="btn btn-sm btn-ghost" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Sample</a>
      </div>
    </div>`;
}

function cheapestBooks(limit = 3) {
  return [...state.books].sort((a, b) => a.priceInr - b.priceInr).slice(0, limit);
}

function searchBooks(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  return state.books
    .map((b) => {
      const hay = [b.title, b.subtitle, b.description, b.category, b.language, ...(b.tags || [])]
        .join(' ')
        .toLowerCase();
      let score = 0;
      if (hay.includes(q)) score += 4;
      for (const w of words) if (hay.includes(w)) score += 1;
      return { b, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((r) => r.b);
}

function answerFor(raw) {
  const text = raw.toLowerCase();
  const has = (...keys) => keys.some((k) => text.includes(k));

  if (has('hi', 'hello', 'hey', 'namaste', 'hii') && text.length < 14) {
    return `Namaste! I'm Hatke Bot. Ask me about prices, the Pick-3 bundle, Hindi editions, coupons or restoring a purchase.`;
  }

  if (has('bundle', 'pick 3', 'pick-3', '3 books', 'three books', 'discount', 'offer', 'sale')) {
    const totals = calculateOrderTotals(getCartBooks());
    return `Pick any 3 e-books and <strong>25% off</strong> applies automatically in your bag — mix coding, comics, Hindi editions, whatever.
      <div class="bot-note">${totals.itemCount > 0 ? `Your bag has ${totals.itemCount} book${totals.itemCount === 1 ? '' : 's'}; add ${totals.booksNeededForBundle} more to unlock it.` : 'Your bag is empty right now.'}</div>
      <button type="button" class="btn btn-sm btn-primary" data-bot-cart>Open bag</button>`;
  }

  if (has('coupon', 'code', 'promo', 'hatke20', 'chai10')) {
    return `Two codes are live: <span class="mono">HATKE20</span> for 20% off orders ₹49+ and <span class="mono">CHAI10</span> for flat ₹10 off orders ₹29+. Enter one in the bag before checkout.
      <div class="bot-note">Bundle discount and coupon can stack — the coupon applies on the bundle price.</div>
      <button type="button" class="btn btn-sm" data-bot-cart>Open bag</button>`;
  }

  if (has('price', 'cheap', '₹9', 'rs 9', '9 rupees', 'budget', 'cost', 'kitna')) {
    const list = cheapestBooks(3);
    return `Cheapest on the shelf right now:<div class="bot-books">${list.map(bookRow).join('')}</div>Prices start at ${formatInr(list[0]?.priceInr || 9)}.`;
  }

  if (has('hindi', 'हिंदी')) {
    const hindi = state.books.filter((b) => b.language === 'hi' || b.language === 'bilingual').slice(0, 3);
    if (!hindi.length) return 'No Hindi edition is live yet — English titles are on the shelf today.';
    return `Hindi and bilingual picks:<div class="bot-books">${hindi.map(bookRow).join('')}</div>`;
  }

  if (has('sample', 'free', 'preview', 'try')) {
    const book = state.books[0];
    return `Every e-book has a free sample you can read in the browser before paying — no signup.
      <div class="bot-note">Open any book and tap <strong>Read Free Sample</strong>.</div>
      ${book ? `<a class="btn btn-sm btn-primary" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Open a sample</a>` : ''}`;
  }

  if (has('buy', 'pay', 'payment', 'upi', 'checkout', 'order', 'khareed')) {
    return `Add books to your bag, apply a coupon if you have one, then tap <strong>Checkout</strong>. Online payment is opening shortly — until then the bag shows your exact total and you can reach us for a manual link.
      <div class="bot-note">Support: ${escapeHtml(HATKE_CONFIG.supportEmail)} • Telegram ${escapeHtml(HATKE_CONFIG.telegramSupport)}</div>
      <button type="button" class="btn btn-sm" data-bot-cart>Open bag</button>`;
  }

  if (has('restore', 'library', 'purchase', 'download', 'lost', 'another device', 'order id')) {
    return `Open <strong>My Library</strong> from the taskbar. Purchases made in this browser appear automatically; on a new device tap <strong>Restore</strong> and enter your order ID plus access token.`;
  }

  if (has('contact', 'support', 'help', 'instagram', 'telegram', 'email', 'whatsapp')) {
    return `Reach Hatke E-Books here:
      <div class="bot-note">Email ${escapeHtml(HATKE_CONFIG.supportEmail)}<br>Instagram ${escapeHtml(HATKE_CONFIG.instagramHandle)}<br>Telegram ${escapeHtml(HATKE_CONFIG.telegramSupport)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <a class="btn btn-sm" href="${HATKE_CONFIG.instagramLink}" target="_blank" rel="noopener">Instagram</a>
        <a class="btn btn-sm" href="${HATKE_CONFIG.telegramLink}" target="_blank" rel="noopener">Telegram</a>
        <a class="btn btn-sm" href="${HATKE_CONFIG.supportEmailLink}">Email us</a>
      </div>`;
  }

  if (has('read', 'reader', 'pen', 'highlight', 'zoom')) {
    return `The browser reader has page jumps, a page slider, zoom, and pen / highlighter tools — open any sample or unlocked book to try them.`;
  }

  if (has('admin', 'portal', 'dashboard')) {
    return `The admin portal is not a public link. Tap the Hatke logo three times to open it.`;
  }

  const found = searchBooks(raw);
  if (found.length) {
    return `Found ${found.length} match${found.length === 1 ? '' : 'es'} for "<em>${escapeHtml(raw)}</em>":<div class="bot-books">${found.map(bookRow).join('')}</div>`;
  }

  return `I did not catch that. Try <em>₹9 books</em>, <em>pick-3 bundle</em>, <em>Hindi editions</em>, <em>coupons</em> or <em>restore purchase</em>. You can also search the shelf with any topic like "DSA" or "comics".`;
}

function bubble(role, html) {
  return `<div class="bot-msg bot-msg-${role}">${html}</div>`;
}

function render() {
  const list = document.getElementById('hatkeBotMessages');
  if (!list) return;
  list.innerHTML = messages.map((m) => bubble(m.role, m.html)).join('');
  list.scrollTop = list.scrollHeight;
  list.querySelectorAll('[data-bot-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeBot();
      openBookDetailModal(btn.dataset.botBook);
    });
  });
  list.querySelectorAll('[data-bot-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeBot();
      openCartDrawer();
    });
  });
}

function push(role, html) {
  messages.push({ role, html });
  render();
}

function send(raw) {
  const text = String(raw || '').trim();
  if (!text) return;
  push('user', escapeHtml(text));
  const typing = document.getElementById('hatkeBotTyping');
  if (typing) typing.hidden = false;
  setTimeout(() => {
    if (typing) typing.hidden = true;
    push('bot', answerFor(text));
  }, 320);
}

export function openBot() {
  const panel = document.getElementById('hatkeBotPanel');
  if (!panel) return;
  panel.hidden = false;
  document.getElementById('hatkeBotFab')?.classList.add('is-open');
  if (!messages.length) {
    push(
      'bot',
      `Namaste! I'm <strong>Hatke Bot</strong>. Ask about a book, the Pick-3 bundle, coupons, Hindi editions or your library.`
    );
  }
  setTimeout(() => document.getElementById('hatkeBotInput')?.focus(), 120);
}

export function closeBot() {
  const panel = document.getElementById('hatkeBotPanel');
  if (panel) panel.hidden = true;
  document.getElementById('hatkeBotFab')?.classList.remove('is-open');
}

export function toggleBot() {
  const panel = document.getElementById('hatkeBotPanel');
  if (!panel) return;
  if (panel.hidden) openBot();
  else closeBot();
}

export function mountChatbot() {
  if (booted) return;
  booted = true;

  const chips = document.getElementById('hatkeBotChips');
  if (chips) {
    chips.innerHTML = CHIPS.map((c) => `<button type="button" class="bot-chip" data-bot-chip="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
    chips.querySelectorAll('[data-bot-chip]').forEach((btn) => {
      btn.addEventListener('click', () => send(btn.dataset.botChip));
    });
  }

  document.getElementById('hatkeBotFab')?.addEventListener('click', toggleBot);
  document.getElementById('hatkeBotClose')?.addEventListener('click', closeBot);
  document.getElementById('hatkeBotForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('hatkeBotInput');
    send(input?.value);
    if (input) input.value = '';
  });

  // Any "Ask" trigger elsewhere on the page.
  window.addEventListener('hatke:open-bot', openBot);
  document.getElementById('tbAskBtn')?.addEventListener('click', openBot);
  document.querySelectorAll('[data-open-bot]').forEach((el) => el.addEventListener('click', openBot));
}

export function botAskAboutBook(bookId) {
  const book = state.books.find((b) => b.id === bookId);
  openBot();
  if (book) send(`Tell me about ${book.title}`);
}

export { openLibraryModal };
