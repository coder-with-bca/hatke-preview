// ============================================================================
// HATKE E-BOOKS — IN-BROWSER SAMPLE & FULL E-BOOK READER
// Page-by-page layout, slider + keyboard arrows, zoom 80-160%, pen/highlight
// with colour picker, bookmarks per book, and reading progress saved per book.
// ============================================================================

import { applyPrefs, playTap } from './services/prefs.js';
import { formatInr } from './services/pricing.js';
import {
  addToCart,
  applyTheme,
  getBookBookmarks,
  getReadingProgress,
  saveBookBookmarks,
  saveReadingProgress,
  state
} from './services/store.js';
import { loadStorefrontData, refreshOrderStatus } from './services/supabase-client.js';
import { escapeHtml, showToast } from './utils/dom.js';

const READER_PREF_KEY = 'hatke-reader-prefs-v1';

const INK_COLORS = [
  { id: 'vermilion', hex: '#E23B1D', label: 'Vermilion' },
  { id: 'marigold', hex: '#FFD13B', label: 'Marigold' },
  { id: 'ink', hex: '#181412', label: 'Charcoal Ink' },
  { id: 'forest', hex: '#166534', label: 'Forest Green' },
  { id: 'plum', hex: '#7C2D68', label: 'Deep Plum' }
];

function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(READER_PREF_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePrefs(patch) {
  const next = { ...readPrefs(), ...patch };
  try {
    localStorage.setItem(READER_PREF_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

function renderSampleChapters(main, book, mode, unlockedOrder) {
  const pages =
    book.samplePages && book.samplePages.length > 0
      ? book.samplePages
      : [
          {
            heading: `${book.title} — Preview`,
            body: [book.description || 'Explore this Hatke edition right here in the browser reader.'],
            callout: ''
          }
        ];

  const isFullUnlocked = mode === 'full' && unlockedOrder;

  const html = pages
    .map(
      (pg, index) => `
    <article class="reader-sheet reader-page-item" data-reader-page="${index + 1}">
      <div class="reader-sheet-head">
        <span>${isFullUnlocked ? 'UNLOCKED EDITION' : 'FREE SAMPLE PREVIEW'}</span>
        <span>PAGE ${index + 1} / ${pages.length}</span>
      </div>
      <h2>${escapeHtml(pg.heading)}</h2>
      ${(pg.body || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      ${pg.callout ? `<div class="reader-callout">${escapeHtml(pg.callout)}</div>` : ''}
      ${pg.code ? `<pre class="reader-code"><code>${escapeHtml(pg.code)}</code></pre>` : ''}
    </article>`
    )
    .join('');

  const endBanner = isFullUnlocked
    ? `<div class="reader-end-card">
        <span class="tag tag-mint">UNLOCKED VIA ${escapeHtml(unlockedOrder.purchaseCode)}</span>
        <h3>End of unlocked chapters</h3>
        <p style="color:var(--ink-muted);max-width:52ch;">
          You have reached the end of the browser edition for "${escapeHtml(book.title)}".
        </p>
        <a class="btn btn-primary" href="index.html#library">Back to My Library</a>
      </div>`
    : `<div class="reader-end-card">
        <span class="tag tag-marigold">END OF FREE SAMPLE</span>
        <h3>Enjoying "${escapeHtml(book.title)}"?</h3>
        <p style="color:var(--ink-muted);max-width:50ch;">
          Unlock all ${book.pageCount || 32} pages for ${book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr)} — or pick any 3 books for 25% off automatically.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-primary" id="readerAddBagBtn">Add to Bag (${book.free || Number(book.priceInr) <= 0 ? 'Free' : formatInr(book.priceInr)}) →</button>
          <a class="btn" href="index.html#books">Browse More Books</a>
        </div>
      </div>`;

  main.innerHTML = html + endBanner;

  document.getElementById('readerAddBagBtn')?.addEventListener('click', () => {
    addToCart(book.id);
    showToast(`Added "${book.title}" to your bag`, 'success');
  });
}

async function renderPdfFromUrl(main, pdfUrl) {
  if (!window.pdfjsLib) {
    throw new Error('PDF.js failed to load.');
  }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const doc = await window.pdfjsLib.getDocument(pdfUrl).promise;
  main.innerHTML = '';

  const width = Math.min(main.clientWidth || window.innerWidth, 860);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = (width / vp1.width) * dpr;
    const viewport = page.getViewport({ scale });

    const wrap = document.createElement('div');
    wrap.className = 'reader-pdf-page reader-page-item';
    wrap.dataset.readerPage = String(p);

    const canvas = document.createElement('canvas');
    canvas.className = 'reader-pdf-canvas';
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.setAttribute('aria-label', `Page ${p}`);
    wrap.appendChild(canvas);
    main.appendChild(wrap);

    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  }
}

function downloadReaderEdition(book) {
  const pages =
    book.samplePages && book.samplePages.length > 0
      ? book.samplePages
      : [{ heading: book.title, body: [book.description || 'Unlocked edition in your Hatke Library.'] }];

  const docHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(book.title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;padding:0 20px;color:#181412;background:#FAF6EE;line-height:1.65;}
h1{border-bottom:2px solid #181412;padding-bottom:10px;}article{background:#FFFDF9;border:1.5px solid #181412;border-radius:12px;padding:22px;margin:18px 0;}
pre{background:#181412;color:#FAF6EE;padding:14px;border-radius:8px;overflow:auto;}</style></head>
<body><h1>${escapeHtml(book.title)}</h1><p><strong>Hatke E-books</strong> · Unlocked edition</p>
${pages
  .map(
    (pg, i) => `<article><h2>${i + 1}. ${escapeHtml(pg.heading)}</h2>${(pg.body || [])
      .map((para) => `<p>${escapeHtml(para)}</p>`)
      .join('')}${pg.callout ? `<p><strong>Note:</strong> ${escapeHtml(pg.callout)}</p>` : ''}${
      pg.code ? `<pre><code>${escapeHtml(pg.code)}</code></pre>` : ''
    }</article>`
  )
  .join('')}</body></html>`;

  const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = `${String(book.slug || book.id || 'hatke-ebook').replace(/[^a-z0-9-_]/gi, '-')}.html`;
  a.click();
  URL.revokeObjectURL(dlUrl);
  showToast(`Downloaded "${book.title}"`, 'success');
}

function mountReaderTools(bookId) {
  const main = document.getElementById('readerMain');
  if (!main) return;

  const pages = () => Array.from(main.querySelectorAll('.reader-page-item'));
  const slider = document.getElementById('readerPageSlider');
  const pageLabel = document.getElementById('readerPageLabel');
  const progressStatus = document.getElementById('readerProgressStatus');

  let currentPage = 1;

  const updatePageIndicators = (pageNum, total) => {
    currentPage = pageNum;
    if (slider) {
      slider.max = String(total);
      slider.value = String(pageNum);
    }
    if (pageLabel) pageLabel.textContent = `${pageNum} / ${total}`;
    if (progressStatus) progressStatus.textContent = `Page ${pageNum} of ${total} · Progress saved`;
    saveReadingProgress(bookId, pageNum, total);
  };

  const syncPage = () => {
    const items = pages();
    if (!items.length) return;
    const marker = window.scrollY + window.innerHeight * 0.35;
    let current = 1;
    items.forEach((el, i) => {
      if (el.getBoundingClientRect().top + window.scrollY <= marker) current = i + 1;
    });
    updatePageIndicators(current, items.length);
  };

  const gotoPage = (index, smooth = true) => {
    const items = pages();
    if (!items.length) return;
    const next = Math.min(items.length, Math.max(1, index));
    items[next - 1]?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    updatePageIndicators(next, items.length);
  };

  window.addEventListener('scroll', syncPage, { passive: true });
  slider?.addEventListener('input', () => gotoPage(Number(slider.value)));
  document.getElementById('readerPrevBtn')?.addEventListener('click', () => gotoPage(currentPage - 1));
  document.getElementById('readerNextBtn')?.addEventListener('click', () => gotoPage(currentPage + 1));

  // Keyboard arrow navigation
  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      gotoPage(currentPage + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      gotoPage(currentPage - 1);
    }
  });

  // Resume saved progress if available
  const savedProgress = getReadingProgress(bookId);
  const initialTotal = pages().length || 1;
  if (savedProgress && savedProgress.page > 1 && savedProgress.page <= initialTotal) {
    setTimeout(() => gotoPage(savedProgress.page, false), 150);
  } else {
    updatePageIndicators(1, initialTotal);
  }

  // Zoom 80% – 160%
  let zoom = Number(readPrefs().zoom) || 100;
  const zoomLabel = document.getElementById('readerZoomLabel');
  const applyZoom = (value) => {
    zoom = Math.min(160, Math.max(80, Math.round(value / 10) * 10));
    main.style.setProperty('--reader-zoom', String(zoom / 100));
    if (zoomLabel) zoomLabel.textContent = `${zoom}%`;
    savePrefs({ zoom });
  };
  applyZoom(zoom);
  document.getElementById('readerZoomIn')?.addEventListener('click', () => applyZoom(zoom + 10));
  document.getElementById('readerZoomOut')?.addEventListener('click', () => applyZoom(zoom - 10));

  // Bookmarks (add, list, jump, remove, saved per book)
  const bmPanel = document.getElementById('readerBookmarksPanel');
  const bmList = document.getElementById('readerBookmarksList');
  const bmCountEl = document.getElementById('bookmarkCount');

  const renderBookmarks = () => {
    const list = getBookBookmarks(bookId);
    if (bmCountEl) bmCountEl.textContent = String(list.length);
    if (!bmList) return;
    if (list.length === 0) {
      bmList.innerHTML = `<p style="font-size:12.5px;color:var(--ink-muted);">No bookmarks yet. Tap "+ Bookmark" on any page.</p>`;
      return;
    }
    bmList.innerHTML = list
      .map(
        (bm) => `
      <div class="reader-bm-row">
        <button type="button" class="btn btn-sm btn-ghost" data-jump-bm="${bm.page}" style="flex:1;justify-content:flex-start;">
          Page ${bm.page}
        </button>
        <button type="button" class="btn btn-sm btn-ghost" data-del-bm="${bm.page}" aria-label="Remove bookmark for page ${bm.page}">✕</button>
      </div>`
      )
      .join('');

    bmList.querySelectorAll('[data-jump-bm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gotoPage(Number(btn.dataset.jumpBm));
        if (bmPanel) bmPanel.hidden = true;
      });
    });

    bmList.querySelectorAll('[data-del-bm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pageNum = Number(btn.dataset.delBm);
        const next = getBookBookmarks(bookId).filter((b) => b.page !== pageNum);
        saveBookBookmarks(bookId, next);
        renderBookmarks();
      });
    });
  };

  renderBookmarks();

  document.getElementById('addBookmarkBtn')?.addEventListener('click', () => {
    const existing = getBookBookmarks(bookId);
    if (!existing.some((b) => b.page === currentPage)) {
      const next = [...existing, { page: currentPage, ts: new Date().toISOString() }].sort((a, b) => a.page - b.page);
      saveBookBookmarks(bookId, next);
      renderBookmarks();
      showToast(`Bookmarked Page ${currentPage}`, 'success');
    } else {
      showToast(`Page ${currentPage} is already bookmarked`);
    }
  });

  document.getElementById('toggleBookmarksBtn')?.addEventListener('click', () => {
    if (bmPanel) bmPanel.hidden = !bmPanel.hidden;
  });
  document.getElementById('closeBookmarksBtn')?.addEventListener('click', () => {
    if (bmPanel) bmPanel.hidden = true;
  });

  // Pen & Highlighter with Colour Choice + Clear Ink (saved per book)
  const inkKey = `hatke-ink:${bookId}`;
  let inkData = {};
  try {
    inkData = JSON.parse(localStorage.getItem(inkKey) || '{}') || {};
  } catch {
    inkData = {};
  }

  let activeTool = null;
  let activeColor = readPrefs().inkColor || INK_COLORS[0].hex;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const colorsHost = document.getElementById('readerInkColors');
  const paintColors = () => {
    if (!colorsHost) return;
    colorsHost.innerHTML = INK_COLORS.map(
      (c) => `<button type="button" class="reader-color-dot" data-ink-color="${c.hex}" aria-label="${c.label}" aria-pressed="${activeColor === c.hex}" style="background:${c.hex};"></button>`
    ).join('');
    colorsHost.querySelectorAll('[data-ink-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeColor = btn.dataset.inkColor;
        savePrefs({ inkColor: activeColor });
        paintColors();
      });
    });
  };
  paintColors();

  const styleFor = (stroke) => {
    const c = stroke.color || '#E23B1D';
    if (stroke.tool === 'highlight') {
      // Translucent highlighter
      return { color: c, alpha: 0.36, width: 16 * dpr };
    }
    return { color: c, alpha: 1, width: 2.4 * dpr };
  };

  const drawStroke = (canvas, stroke) => {
    const ctx = canvas.getContext('2d');
    const st = styleFor(stroke);
    ctx.save();
    ctx.globalAlpha = st.alpha;
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    stroke.pts.forEach(([x, y], i) => {
      const px = x * canvas.width;
      const py = y * canvas.height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    if (stroke.pts.length === 1) {
      const [x, y] = stroke.pts[0];
      ctx.lineTo(x * canvas.width + 0.6, y * canvas.height + 0.6);
    }
    ctx.stroke();
    ctx.restore();
  };

  const redrawPage = (index) => {
    const sheet = pages()[index];
    const canvas = sheet?.querySelector('.reader-ink-layer');
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    (inkData[index] || []).forEach((stroke) => drawStroke(canvas, stroke));
  };

  const persistInk = () => {
    try {
      localStorage.setItem(inkKey, JSON.stringify(inkData));
    } catch {
      // Ignore quota errors
    }
  };

  const sizeCanvas = (sheet, canvas) => {
    const rect = sheet.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  };

  const setupSheets = () => {
    pages().forEach((sheet, index) => {
      let canvas = sheet.querySelector('.reader-ink-layer');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'reader-ink-layer';
        sheet.appendChild(canvas);
      }
      sizeCanvas(sheet, canvas);
      redrawPage(index);
      if (canvas.dataset.bound === '1') return;
      canvas.dataset.bound = '1';

      let stroke = null;
      const point = (event) => {
        const rect = canvas.getBoundingClientRect();
        return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
      };

      canvas.addEventListener('pointerdown', (event) => {
        if (!activeTool) return;
        event.preventDefault();
        canvas.setPointerCapture?.(event.pointerId);
        stroke = { tool: activeTool, color: activeColor, pts: [point(event)] };
        (inkData[index] = inkData[index] || []).push(stroke);
        drawStroke(canvas, stroke);
      });

      canvas.addEventListener('pointermove', (event) => {
        if (!stroke) return;
        event.preventDefault();
        stroke.pts.push(point(event));
        redrawPage(index);
      });

      const finish = () => {
        if (!stroke) return;
        stroke = null;
        persistInk();
      };
      canvas.addEventListener('pointerup', finish);
      canvas.addEventListener('pointercancel', finish);
      canvas.addEventListener('pointerleave', finish);
    });
  };

  const setTool = (tool) => {
    activeTool = activeTool === tool ? null : tool;
    document.querySelectorAll('[data-ink-tool]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.inkTool === activeTool));
    });
    pages().forEach((sheet) => {
      sheet.classList.toggle('ink-active', Boolean(activeTool));
    });
    if (activeTool) showToast(activeTool === 'pen' ? 'Pen on — draw on the page' : 'Highlighter on', 'success');
  };

  document.querySelectorAll('[data-ink-tool]').forEach((btn) => {
    btn.addEventListener('click', () => setTool(btn.dataset.inkTool));
  });

  document.getElementById('inkClearBtn')?.addEventListener('click', () => {
    inkData = {};
    persistInk();
    pages().forEach((_, index) => redrawPage(index));
    showToast('Ink cleared for this book', 'success');
  });

  setupSheets();
  setTimeout(setupSheets, 400);
  window.addEventListener('resize', () => {
    clearTimeout(window.__hkInkResize);
    window.__hkInkResize = setTimeout(setupSheets, 250);
  });
}

async function initReader() {
  applyTheme(state.theme, false);
  applyPrefs();
  await loadStorefrontData();

  document.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('button, .btn')) playTap();
    },
    { passive: true }
  );

  const params = new URLSearchParams(location.search);
  const bookId = params.get('book') || state.books[0]?.id || '';
  const mode = params.get('mode') === 'full' ? 'full' : 'sample';
  const orderCode = params.get('order') || '';
  const pdfSrc = params.get('src') || '';

  const book = state.books.find((b) => String(b.id) === String(bookId)) || state.books[0];
  const main = document.getElementById('readerMain');
  const titleEl = document.getElementById('readerTitle');
  const subEl = document.getElementById('readerSub');

  const backBtn = document.getElementById('readerBackBtn');
  backBtn?.addEventListener('click', (e) => {
    if (history.length > 1 && document.referrer && document.referrer.startsWith(location.origin)) {
      e.preventDefault();
      history.back();
    }
  });

  const prefs = readPrefs();
  const applyMode = (m) => {
    document.body.dataset.readerMode = m;
    savePrefs({ mode: m });
  };
  applyMode(prefs.mode || (state.theme === 'ink' ? 'night' : 'paper'));

  let fontSize = Number(prefs.fontSize) || 16;
  const applyFont = (sz) => {
    fontSize = Math.min(22, Math.max(13, sz));
    document.documentElement.style.setProperty('--reader-font-size', `${fontSize}px`);
    savePrefs({ fontSize });
  };
  applyFont(fontSize);

  document.querySelectorAll('[data-reader-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyMode(btn.dataset.readerTheme));
  });
  document.getElementById('fontSmallerBtn')?.addEventListener('click', () => applyFont(fontSize - 1));
  document.getElementById('fontLargerBtn')?.addEventListener('click', () => applyFont(fontSize + 1));

  if (!book) {
    if (main) main.innerHTML = '<div class="empty-state"><h3>Book not found</h3></div>';
    return;
  }

  document.title = `${book.title} | Hatke Reader`;
  if (titleEl) titleEl.textContent = book.title;
  if (subEl) {
    subEl.textContent = mode === 'full' ? 'Full Access Mode' : `Free Sample • ${book.pageCount || 32} Pages`;
  }

  let unlockedOrder = null;
  if (mode === 'full' && orderCode) {
    const localOrder = state.orders.find((o) => o.purchaseCode === orderCode);
    if (localOrder) {
      const fresh = await refreshOrderStatus(orderCode, localOrder.accessToken);
      if (fresh?.paymentStatus === 'paid' && fresh?.approvalStatus === 'approved') {
        unlockedOrder = fresh;
      }
    }
  }

  if (mode === 'full' && !unlockedOrder && !pdfSrc) {
    if (main) {
      main.innerHTML = `
        <div class="empty-state">
          <h3>Purchase Approval Required</h3>
          <p style="color:var(--ink-muted);margin:8px 0 14px;">
            This full e-book unlocks once payment is approved in My Library. You can read the free sample right now!
          </p>
          <a class="btn btn-primary" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Open Free Sample</a>
        </div>`;
    }
    return;
  }

  const targetPdf = pdfSrc || (mode === 'full' ? book.fileLink : book.sampleUrl);
  if (targetPdf && /\.pdf(\?|$)/i.test(targetPdf)) {
    try {
      await renderPdfFromUrl(main, targetPdf);
    } catch {
      renderSampleChapters(main, book, mode, unlockedOrder);
    }
  } else {
    renderSampleChapters(main, book, mode, unlockedOrder);
  }

  document.getElementById('readerDownloadBtn')?.addEventListener('click', () => downloadReaderEdition(book));

  mountReaderTools(book.id);
}

initReader().catch((err) => {
  console.error('Reader error:', err);
});
