// ============================================================================
// HATKE E-BOOKS — ASK HATKE BOT
// Answers from live catalog, coupons, bundle rules, Hindi editions, how to buy,
// restore purchase, and business settings.
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { calculateOrderTotals, formatInr } from '../services/pricing.js';
import { getActiveBooks, getCartBooks, state } from '../services/store.js';
import { escapeHtml } from '../utils/dom.js';
import { openBookDetailModal } from './modals.js';

const CHIPS = [
  '₹9 books',
  'Pick-3 bundle',
  'Coupons',
  'Hindi editions',
  'Free sample',
  'How to buy',
  'Restore purchase',
  'Contact'
];

let booted = false;
let messages = [];
let navigateFn = null;

function bookRow(book) {
  const isFree = Boolean(book.free) || Number(book.priceInr) <= 0;
  return `
    <div class="bot-book-row">
      <div style="min-width:0;">
        <div class="bot-book-title">${escapeHtml(book.title)}</div>
        <div class="bot-book-meta">${isFree ? 'Free' : formatInr(book.priceInr)} • ${escapeHtml(
          book.language === 'hi' ? 'Hindi' : book.language === 'bilingual' ? 'HI + EN' : 'English'
        )} • ${book.pageCount || 32}p</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button type="button" class="btn btn-sm" data-bot-book="${escapeHtml(book.id)}">Details</button>
        <a class="btn btn-sm btn-ghost" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Sample</a>
      </div>
    </div>`;
}

function cheapestBooks(limit = 3) {
  return [...getActiveBooks()].sort((a, b) => (Number(a.priceInr) || 0) - (Number(b.priceInr) || 0)).slice(0, limit);
}

function searchBooks(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  return getActiveBooks()
    .map((b) => {
      const hay = [b.title, b.subtitle, b.description, b.category, b.language, ...(b.subjects || []), ...(b.tags || [])]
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
  const active = getActiveBooks();

  if (has('hi', 'hello', 'hey', 'namaste', 'hii') && text.length < 16) {
    return `Namaste! I'm Hatke Bot. Ask me about book titles, prices, the Pick-3 bundle, coupons, Hindi editions, free samples, or restoring a purchase.`;
  }

  if (has('bundle', 'pick 3', 'pick-3', '3 books', 'three books', 'discount', 'offer', 'sale')) {
    const totals = calculateOrderTotals(getCartBooks());
    return `Pick any 3 e-books and <strong>25% off</strong> applies automatically in your bag — mix coding, comics, Hindi editions, or 30-day plans.
      <div class="bot-note">${
        totals.itemCount > 0
          ? `Your bag has ${totals.itemCount} book${totals.itemCount === 1 ? '' : 's'}; ${
              totals.booksNeededForBundle > 0
                ? `add ${totals.booksNeededForBundle} more to unlock it.`
                : 'bundle unlocked!'
            }`
          : 'Your bag is empty right now.'
      }</div>
      <button type="button" class="btn btn-sm btn-primary" data-bot-nav="bag">Open Bag</button>`;
  }

  if (has('coupon', 'code', 'promo', 'hatke20', 'chai10')) {
    const live = (state.coupons || []).filter((c) => c.active !== false);
    if (!live.length) {
      return `No coupon codes are active right now, though the Pick-3 Bundle still gives 25% off any 3 books!`;
    }
    const listHtml = live
      .map(
        (c) =>
          `<span class="mono" style="font-weight:800;">${escapeHtml(c.code)}</span> (${escapeHtml(
            c.label || (c.discountType === 'flat' ? `Flat ₹${c.discountValue} off` : `${c.discountPercent || c.discountValue}% off`)
          )})`
      )
      .join('<br>');
    return `Active coupon codes:<div class="bot-note">${listHtml}</div>Enter a code in your <strong>Bag</strong> before checkout.
      <div style="margin-top:8px;"><button type="button" class="btn btn-sm btn-primary" data-bot-nav="bag">Open Bag</button></div>`;
  }

  if (has('price', 'cheap', '₹9', 'rs 9', '9 rupees', 'budget', 'cost', 'kitna')) {
    const list = cheapestBooks(3);
    if (!list.length) return `No books are currently listed.`;
    return `Most affordable picks right now:<div class="bot-books">${list.map(bookRow).join('')}</div>Prices start at ${formatInr(
      list[0]?.priceInr || 9
    )}.`;
  }

  if (has('hindi', 'हिंदी', 'bilingual', 'hinglish')) {
    const hindi = active.filter((b) => b.language === 'hi' || b.language === 'bilingual').slice(0, 3);
    if (!hindi.length) return 'No Hindi edition is live right now — check back soon.';
    return `Hindi &amp; bilingual editions:<div class="bot-books">${hindi.map(bookRow).join('')}</div>`;
  }

  if (has('sample', 'free', 'preview', 'try')) {
    const book = active[0];
    return `Every e-book includes a free sample chapter you can read directly in the browser reader — no signup required.
      <div class="bot-note">Tap <strong>Sample</strong> on any book card to start reading.</div>
      ${book ? `<a class="btn btn-sm btn-primary" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Open a sample</a>` : ''}`;
  }

  if (has('buy', 'pay', 'payment', 'upi', 'checkout', 'order', 'khareed')) {
    return `How to buy:<div class="bot-note">1. Add books to your <strong>Bag</strong> (or tap <strong>Buy Now</strong>)<br>2. Enter your name &amp; contact<br>3. Scan the UPI QR or copy UPI ID <span class="mono">${escapeHtml(
      state.settings.upiId || HATKE_CONFIG.upiId
    )}</span> and tap <strong>I have paid</strong><br>4. Your order ID (HTK-XXXX) unlocks in <strong>My Library</strong> once approved.</div>
      <button type="button" class="btn btn-sm btn-primary" data-bot-nav="bag">Open Bag</button>`;
  }

  if (has('restore', 'library', 'purchase', 'download', 'lost', 'another device', 'order id')) {
    return `Open <strong>My Library</strong> to read or download approved books. To restore on a new device, enter your <strong>Order ID (HTK-XXXX)</strong> and <strong>Access Token</strong> in the Restore form at the top of My Library.
      <div style="margin-top:8px;"><button type="button" class="btn btn-sm btn-primary" data-bot-nav="library">Open My Library</button></div>`;
  }

  if (has('contact', 'support', 'help', 'instagram', 'telegram', 'email', 'whatsapp')) {
    const email = state.settings.supportEmail || HATKE_CONFIG.supportEmail;
    const tg = state.settings.telegramLink || HATKE_CONFIG.telegramLink;
    const ig = state.settings.instagramLink || HATKE_CONFIG.instagramLink;
    return `Reach ${escapeHtml(state.settings.brandName || 'Hatke E-books')}:
      <div class="bot-note">Email: ${escapeHtml(email)}<br>Instagram: ${escapeHtml(
      state.settings.instagramHandle || HATKE_CONFIG.instagramHandle
    )}<br>Telegram: ${escapeHtml(state.settings.telegramSupport || HATKE_CONFIG.telegramSupport)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <a class="btn btn-sm" href="${escapeHtml(ig)}" target="_blank" rel="noopener">Instagram</a>
        <a class="btn btn-sm" href="${escapeHtml(tg)}" target="_blank" rel="noopener">Telegram</a>
        <a class="btn btn-sm" href="mailto:${escapeHtml(email)}">Email us</a>
      </div>`;
  }

  if (has('read', 'reader', 'pen', 'highlight', 'zoom', 'bookmark')) {
    return `The browser reader includes a page slider, keyboard arrows, zoom (80–160%), pen &amp; highlighter with colour choices, and per-book bookmarks.`;
  }

  const found = searchBooks(raw);
  if (found.length) {
    return `Found ${found.length} match${found.length === 1 ? '' : 'es'} for "<em>${escapeHtml(raw)}</em>":<div class="bot-books">${found
      .map(bookRow)
      .join('')}</div>`;
  }

  return `I did not catch that. Try <em>₹9 books</em>, <em>Pick-3 bundle</em>, <em>Coupons</em>, <em>Hindi editions</em>, <em>How to buy</em> or <em>Restore purchase</em>. Or type any topic like "DSA" or "Python".`;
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
  list.querySelectorAll('[data-bot-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeBot();
      navigateFn?.(btn.dataset.botNav);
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
  }, 260);
}

export function openBot() {
  const panel = document.getElementById('hatkeBotPanel');
  if (!panel) return;
  panel.hidden = false;
  document.getElementById('hatkeBotFab')?.classList.add('is-open');
  if (!messages.length) {
    push(
      'bot',
      `Namaste! I'm <strong>Hatke Bot</strong>. Ask about any book, the Pick-3 bundle, coupons, Hindi editions, or restoring a purchase.`
    );
  }
  setTimeout(() => document.getElementById('hatkeBotInput')?.focus(), 100);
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

export function mountChatbot({ onNavigate } = {}) {
  navigateFn = onNavigate || null;
  if (booted) return;
  booted = true;

  const chips = document.getElementById('hatkeBotChips');
  if (chips) {
    chips.innerHTML = CHIPS.map(
      (c) => `<button type="button" class="bot-chip" data-bot-chip="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    ).join('');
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

  window.addEventListener('hatke:open-bot', openBot);
  document.getElementById('tbAskBtn')?.addEventListener('click', openBot);
  document.querySelectorAll('[data-open-bot]').forEach((el) => el.addEventListener('click', openBot));
}
