// ============================================================================
// HATKE E-BOOKS — IN-BROWSER SAMPLE & FULL E-BOOK READER
// Supports PDF.js URLs (Supabase Storage) and interactive sample zine chapters.
// ============================================================================

import { formatInr } from './services/pricing.js';
import { addToCart, state } from './services/store.js';
import { loadStorefrontData, refreshOrderStatus } from './services/supabase-client.js';
import { escapeHtml, showToast } from './utils/dom.js';

const READER_PREF_KEY = 'hatke-reader-prefs-v1';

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
  const pages = book.samplePages && book.samplePages.length > 0
    ? book.samplePages
    : [
        {
          heading: `${book.title} — Preview`,
          body: [book.description || 'Sample pages will appear here once the file is attached.'],
          callout: ''
        }
      ];

  const isFullUnlocked = mode === 'full' && unlockedOrder;

  const html = pages
    .map(
      (pg, index) => `
    <article class="reader-sheet" data-reader-page="${index + 1}">
      <div class="reader-sheet-head">
        <span>${isFullUnlocked ? 'UNLOCKED EDITION' : 'FREE SAMPLE PREVIEW'}</span>
        <span>CHAPTER ${index + 1} / ${pages.length}</span>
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
        <h3>End of your unlocked chapters</h3>
        <p style="color:var(--ink-muted);max-width:52ch;">
          Full PDF pages open right here as soon as the e-book file is attached to your order.
        </p>
        <a class="btn btn-primary" href="index.html#library">Back to My Library</a>
      </div>`
    : `<div class="reader-end-card">
        <span class="tag tag-marigold">END OF FREE SAMPLE</span>
        <h3>Like the vibe of "${escapeHtml(book.title)}"?</h3>
        <p style="color:var(--ink-muted);max-width:50ch;">
          Unlock all ${book.pageCount || 32} pages for ${formatInr(book.priceInr)} — or pick any 3 books for 25% off automatically.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-primary" id="readerAddBagBtn">Add to Bag (${formatInr(book.priceInr)}) →</button>
          <a class="btn" href="index.html#catalogSection">Browse More</a>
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

    const canvas = document.createElement('canvas');
    canvas.className = 'reader-pdf-canvas';
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.setAttribute('aria-label', `Page ${p}`);
    main.appendChild(canvas);

    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  }
}


// ---------------------------------------------------------------------------
// Reader tools: page slider, zoom, pen & highlighter (stored per book)
// ---------------------------------------------------------------------------
function mountReaderTools(bookId) {
  const main = document.getElementById('readerMain');
  if (!main) return;

  const pages = () => Array.from(main.querySelectorAll('.reader-sheet, .reader-pdf-canvas'));
  const slider = document.getElementById('readerPageSlider');
  const pageLabel = document.getElementById('readerPageLabel');

  const syncPage = () => {
    const items = pages();
    if (!items.length) return;
    if (slider) slider.max = String(items.length);
    const marker = window.scrollY + window.innerHeight * 0.32;
    let current = 1;
    items.forEach((el, i) => {
      if (el.getBoundingClientRect().top + window.scrollY <= marker) current = i + 1;
    });
    if (slider) slider.value = String(current);
    if (pageLabel) pageLabel.textContent = `${current} / ${items.length}`;
  };

  const gotoPage = (index) => {
    const items = pages();
    if (!items.length) return;
    const next = Math.min(items.length, Math.max(1, index));
    items[next - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (slider) slider.value = String(next);
    if (pageLabel) pageLabel.textContent = `${next} / ${items.length}`;
  };

  window.addEventListener('scroll', syncPage, { passive: true });
  slider?.addEventListener('input', () => gotoPage(Number(slider.value)));
  document.getElementById('readerPrevBtn')?.addEventListener('click', () => gotoPage(Number(slider?.value || 1) - 1));
  document.getElementById('readerNextBtn')?.addEventListener('click', () => gotoPage(Number(slider?.value || 1) + 1));
  syncPage();
  setTimeout(syncPage, 500);

  // zoom
  let zoom = Number(readPrefs().zoom) || 100;
  const zoomLabel = document.getElementById('readerZoomLabel');
  const applyZoom = (value) => {
    zoom = Math.min(160, Math.max(80, Math.round(value / 10) * 10));
    document.documentElement.style.setProperty('--reader-zoom', String(zoom / 100));
    main.style.setProperty('--reader-zoom', String(zoom / 100));
    if (zoomLabel) zoomLabel.textContent = `${zoom}%`;
    savePrefs({ zoom });
  };
  applyZoom(zoom);
  document.getElementById('readerZoomIn')?.addEventListener('click', () => applyZoom(zoom + 10));
  document.getElementById('readerZoomOut')?.addEventListener('click', () => applyZoom(zoom - 10));

  // pen / highlighter
  const inkKey = `hatke-ink:${bookId}`;
  let inkData = {};
  try {
    inkData = JSON.parse(localStorage.getItem(inkKey) || '{}') || {};
  } catch {
    inkData = {};
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let activeTool = null;

  const styleFor = (tool) =>
    tool === 'highlight'
      ? { color: 'rgba(255, 209, 59, 0.45)', width: 16 * dpr, cap: 'round' }
      : { color: '#E23B1D', width: 2.2 * dpr, cap: 'round' };

  const drawStroke = (canvas, stroke) => {
    const ctx = canvas.getContext('2d');
    const st = styleFor(stroke.tool);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.lineCap = st.cap;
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
  };

  const redrawPage = (index) => {
    const sheet = main.querySelectorAll('.reader-sheet')[index];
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
    main.querySelectorAll('.reader-sheet').forEach((sheet, index) => {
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
        stroke = { tool: activeTool, pts: [point(event)] };
        (inkData[index] = inkData[index] || []).push(stroke);
        drawStroke(canvas, stroke);
      });
      canvas.addEventListener('pointermove', (event) => {
        if (!stroke) return;
        event.preventDefault();
        stroke.pts.push(point(event));
        const ctx = canvas.getContext('2d');
        const st = styleFor(stroke.tool);
        const pts = stroke.pts;
        const a = pts[pts.length - 2];
        const b = pts[pts.length - 1];
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width;
        ctx.lineCap = st.cap;
        ctx.beginPath();
        ctx.moveTo(a[0] * canvas.width, a[1] * canvas.height);
        ctx.lineTo(b[0] * canvas.width, b[1] * canvas.height);
        ctx.stroke();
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
    main.querySelectorAll('.reader-sheet').forEach((sheet) => {
      sheet.classList.toggle('ink-active', Boolean(activeTool));
    });
    if (activeTool) showToast(activeTool === 'pen' ? 'Pen on - draw on the page' : 'Highlighter on', 'success');
  };

  document.querySelectorAll('[data-ink-tool]').forEach((btn) => {
    btn.addEventListener('click', () => setTool(btn.dataset.inkTool));
  });
  document.getElementById('inkClearBtn')?.addEventListener('click', () => {
    inkData = {};
    persistInk();
    main.querySelectorAll('.reader-sheet').forEach((sheet, index) => redrawPage(index));
    showToast('Ink cleared for this book', 'success');
  });

  setupSheets();
  setTimeout(setupSheets, 600);
  window.addEventListener('resize', () => {
    clearTimeout(window.__hkInkResize);
    window.__hkInkResize = setTimeout(setupSheets, 250);
  });
}

async function initReader() {
  await loadStorefrontData();

  const params = new URLSearchParams(location.search);
  const bookId = params.get('book') || state.books[0]?.id || '';
  const mode = params.get('mode') === 'full' ? 'full' : 'sample';
  const orderCode = params.get('order') || '';
  const pdfSrc = params.get('src') || '';

  const book = state.books.find((b) => b.id === bookId) || state.books[0];
  const main = document.getElementById('readerMain');
  const titleEl = document.getElementById('readerTitle');
  const subEl = document.getElementById('readerSub');
  const bookmarkEl = document.getElementById('readerBookmarkStatus');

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
            This full e-book unlocks once payment is verified. You can still read the free sample immediately!
          </p>
          <a class="btn btn-primary" href="reader.html?book=${encodeURIComponent(book.id)}&mode=sample">Open Free Sample</a>
        </div>`;
    }
    return;
  }

  const targetPdf = pdfSrc || (mode === 'sample' ? book.sampleUrl : '');
  if (targetPdf) {
    try {
      await renderPdfFromUrl(main, targetPdf);
    } catch {
      renderSampleChapters(main, book, mode, unlockedOrder);
    }
  } else {
    renderSampleChapters(main, book, mode, unlockedOrder);
  }

  // Save/restore reading bookmark per book
  const bookmarkKey = `hatke-bookmark:${book.id}`;
  const savedScroll = Number(localStorage.getItem(bookmarkKey) || 0);
  if (savedScroll > 120) {
    if (bookmarkEl) bookmarkEl.textContent = 'Resumed saved spot';
    window.scrollTo({ top: savedScroll, behavior: 'smooth' });
  }

  document.getElementById('saveBookmarkBtn')?.addEventListener('click', () => {
    localStorage.setItem(bookmarkKey, String(Math.round(window.scrollY)));
    if (bookmarkEl) bookmarkEl.textContent = 'Bookmark saved!';
    showToast('Reading position saved locally', 'success');
  });

  mountReaderTools(book.id);
}

initReader().catch((err) => {
  console.error('Reader error:', err);
});
