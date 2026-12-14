// ============================================================================
// HATKE E-BOOKS — FULL SETTINGS PAGE (ITEMS 68–88)
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import {
  ACCENT_PRESETS,
  BG_PRESETS,
  FONT_MAP,
  getPrefs,
  playTap,
  resetAllPrefs,
  setPref
} from '../services/prefs.js';
import { applyTheme, readJson, state, STORAGE_KEYS, writeJson } from '../services/store.js';
import { escapeHtml, showToast } from '../utils/dom.js';

const UI_THEMES = [
  { id: 'default', label: 'Default' },
  { id: 'neon', label: 'Neon' },
  { id: 'site', label: 'Site default' },
  { id: 'matte', label: 'Matte' },
  { id: 'neu', label: 'Neumorphism' },
  { id: 'clay', label: 'Claymorphism' },
  { id: 'aurora', label: 'Aurora gradients' },
  { id: 'brutal', label: 'Neo-Brutalism' },
  { id: 'bento', label: 'Bento grid' },
  { id: 'outline', label: 'Flat outline' },
  { id: 'contrast', label: 'High contrast' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'sky', label: 'Sky blue light' }
];

const ACCENT_OPTIONS = [
  { id: 'teal', label: 'Teal' },
  { id: 'blue', label: 'Blue' },
  { id: 'violet', label: 'Violet' },
  { id: 'pink', label: 'Pink' },
  { id: 'orange', label: 'Orange' },
  { id: 'green', label: 'Green' },
  { id: 'red', label: 'Red' },
  { id: 'indigo', label: 'Indigo' },
  { id: 'cyan', label: 'Cyan' },
  { id: 'lime', label: 'Lime' },
  { id: 'rose', label: 'Rose' },
  { id: 'gold', label: 'Gold' }
];

const FONT_OPTIONS = [
  { id: 'default', label: 'Site default' },
  { id: 'serif', label: 'Serif reading' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'mono', label: 'Mono' },
  { id: 'poppins', label: 'Poppins' },
  { id: 'nunito', label: 'Nunito' },
  { id: 'quicksand', label: 'Quicksand' },
  { id: 'merri', label: 'Merriweather' },
  { id: 'playfair', label: 'Playfair elegant' },
  { id: 'caveat', label: 'Handwritten' }
];

const LINE_OPTIONS = [
  { id: 'default', label: 'Normal' },
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'tight', label: 'Tight' },
  { id: 'cosy', label: 'Cosy' },
  { id: 'loose', label: 'Loose' },
  { id: 'airy', label: 'Airy' },
  { id: 'xairy', label: 'Extra airy' }
];

const CORNER_OPTIONS = [
  { id: 'soft', label: 'Soft' },
  { id: 'round', label: 'Round' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'pill', label: 'Pill' },
  { id: 'leaf', label: 'Leaf' }
];

const BTN_OPTIONS = [
  { id: 'default', label: 'Soft' },
  { id: 'pill', label: 'Pill' },
  { id: 'square', label: 'Square' },
  { id: 'round', label: 'Rounded' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'tab', label: 'Tab' },
  { id: 'blob', label: 'Blob' }
];

const CARD_OPTIONS = [
  { id: 'default', label: 'Default' },
  { id: 'flat', label: 'Flat' },
  { id: 'outlined', label: 'Outlined' },
  { id: 'soft', label: 'Soft round' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'glow', label: 'Glow' },
  { id: 'double', label: 'Double border' }
];

const PATTERN_OPTIONS = [
  { id: 'default', label: 'None' },
  { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' },
  { id: 'lines', label: 'Diagonal lines' },
  { id: 'cross', label: 'Crosshatch' },
  { id: 'waves', label: 'Waves' },
  { id: 'hex', label: 'Hexagons' },
  { id: 'stars', label: 'Stars' },
  { id: 'noise', label: 'Noise' },
  { id: 'circles', label: 'Circles' },
  { id: 'zigzag', label: 'Zigzag' }
];

const DENSITY_OPTIONS = [
  { id: 'default', label: 'Comfortable' },
  { id: 'compact', label: 'Compact' },
  { id: 'roomy', label: 'Roomy' },
  { id: 'tight', label: 'Very compact' },
  { id: 'cosy', label: 'Cosy' },
  { id: 'airy', label: 'Airy' }
];

const CARD_SIZE_OPTIONS = [
  { id: 'default', label: 'Standard' },
  { id: 'compact', label: 'Compact' },
  { id: 'large', label: 'Large' }
];

const NAV_STYLE_OPTIONS = [
  { id: 'classic', label: 'Classic' },
  { id: 'glow', label: 'Glow underline' },
  { id: 'raised', label: 'Raised centre' },
  { id: 'notch', label: 'Notch' },
  { id: 'pill', label: 'Floating pill' },
  { id: 'icons', label: 'Icons only' },
  { id: 'segment', label: 'Segmented' },
  { id: 'square', label: 'Square edges' },
  { id: 'dock', label: 'Floating dock' }
];

const CART_BG_OPTIONS = [
  { id: 'default', label: 'Default' },
  { id: 'page', label: 'Match page' },
  { id: 'clean', label: 'Clean card' },
  { id: 'tint', label: 'Accent tint' },
  { id: 'glass', label: 'Frosted glass' }
];

const ANIM_OPTIONS = [
  { id: 'default', label: 'Normal' },
  { id: 'off', label: 'Reduced' },
  { id: 'slow', label: 'Slow and smooth' },
  { id: 'snappy', label: 'Snappy' },
  { id: 'bouncy', label: 'Bouncy' },
  { id: 'pop', label: 'Press pop' }
];

const GLASS_OPTIONS = [
  { id: 'default', label: 'Blur' },
  { id: 'flat', label: 'Flat no blur' },
  { id: 'frost', label: 'Frosted strong' },
  { id: 'soft', label: 'Soft blur' },
  { id: 'tint', label: 'Tinted glass' },
  { id: 'clear', label: 'Clear glass' }
];

const SOUND_STYLES = [
  { id: 'chime', label: 'Chime' },
  { id: 'pop', label: 'Pop' },
  { id: 'click', label: 'Click' },
  { id: 'drop', label: 'Drop' },
  { id: 'bell', label: 'Bell' },
  { id: 'bubble', label: 'Bubble' },
  { id: 'wood', label: 'Wood' },
  { id: 'star', label: 'Star' },
  { id: 'calm', label: 'Calm' },
  { id: 'toy', label: 'Toy' }
];

const TAP_SIZES = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'default', label: 'Standard' },
  { id: 'large', label: 'Large' },
  { id: 'xlarge', label: 'Extra large' },
  { id: 'huge', label: 'Huge' }
];

function optionGrid(key, options, currentVal, extraFn = null) {
  return `<div class="seg-row">${options
    .map((o) => {
      const active = currentVal === o.id;
      const extra = extraFn ? extraFn(o) : '';
      return `<button type="button" class="seg-btn ${active ? 'is-on' : ''}" data-pref-key="${key}" data-pref-val="${o.id}" aria-pressed="${active}" ${extra}>${escapeHtml(o.label)}</button>`;
    })
    .join('')}</div>`;
}

export function renderSettingsPage() {
  const host = document.getElementById('settingsPageContainer');
  if (!host) return;

  const p = getPrefs();
  const isPaper = state.theme === 'paper';
  const igLink = state.settings.instagramLink || HATKE_CONFIG.instagramLink;
  const ytLink = state.settings.youtubeLink || HATKE_CONFIG.youtubeLink;
  const email = state.settings.supportEmail || HATKE_CONFIG.supportEmail;
  const tgLink = state.settings.telegramLink || HATKE_CONFIG.telegramLink;
  const calls = readJson(STORAGE_KEYS.callRequests, []);

  host.innerHTML = `
    <div class="settings-grid">
      <div class="settings-col">
        <!-- Theme & UI Variant -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Theme</span>
            <span class="set-block-value">${isPaper ? 'Paper (Light)' : 'Ink (Dark)'}</span>
          </div>
          <div class="seg-row">
            <button type="button" class="seg-btn ${isPaper ? 'is-on' : ''}" id="spThemePaperBtn">☀ Paper (Light)</button>
            <button type="button" class="seg-btn ${!isPaper ? 'is-on' : ''}" id="spThemeInkBtn">☾ Ink (Dark)</button>
          </div>
        </section>

        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">UI theme variant</span>
            <span class="set-block-value">${escapeHtml(UI_THEMES.find((u) => u.id === p.uiTheme)?.label || p.uiTheme)}</span>
          </div>
          ${optionGrid('uiTheme', UI_THEMES, p.uiTheme)}
        </section>

        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Parallax &amp; Micro-interactions</span>
          </div>
          <div class="seg-row">
            <button type="button" class="seg-btn ${p.parallax === 'on' ? 'is-on' : ''}" data-pref-toggle="parallax" aria-pressed="${p.parallax === 'on'}">
              Parallax scrolling: ${p.parallax === 'on' ? 'On' : 'Off'}
            </button>
            <button type="button" class="seg-btn ${p.hoverFx === 'on' ? 'is-on' : ''}" data-pref-toggle="hoverFx" aria-pressed="${p.hoverFx === 'on'}">
              Hover &amp; micro-interactions: ${p.hoverFx === 'on' ? 'On' : 'Off'}
            </button>
          </div>
        </section>

        <!-- Colours -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Background colour</span>
            <span class="set-block-value">${escapeHtml(BG_PRESETS[p.bgTone]?.label || 'Warm paper')}</span>
          </div>
          <div class="swatch-row">
            ${Object.entries(BG_PRESETS)
              .map(
                ([id, info]) => `<button type="button" class="swatch ${p.bgTone === id ? 'is-on' : ''}" data-pref-key="bgTone" data-pref-val="${id}" aria-pressed="${p.bgTone === id}">
                  <i style="background:${info.lightBg};"></i>${escapeHtml(info.label)}
                </button>`
              )
              .join('')}
          </div>
        </section>

        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Accent colour (Hatke palette)</span>
            <span class="set-block-value">${escapeHtml(ACCENT_OPTIONS.find((a) => a.id === p.accent)?.label || 'Red')}</span>
          </div>
          <div class="swatch-row">
            ${ACCENT_OPTIONS.map((a) => {
              const info = ACCENT_PRESETS[a.id];
              return `<button type="button" class="swatch ${p.accent === a.id ? 'is-on' : ''}" data-pref-key="accent" data-pref-val="${a.id}" aria-pressed="${p.accent === a.id}">
                <i style="background:${info.hex};"></i>${escapeHtml(a.label)}
              </button>`;
            }).join('')}
          </div>
        </section>

        <!-- Fonts, Text size & Line spacing -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Font choice</span>
            <span class="set-block-value">${escapeHtml(FONT_OPTIONS.find((f) => f.id === p.font)?.label || 'Site default')}</span>
          </div>
          ${optionGrid('font', FONT_OPTIONS, p.font, (o) => `style="font-family:${escapeHtml(FONT_MAP[o.id])}"`)}
        </section>

        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Text size</span>
            <span class="set-block-value" id="spFontScaleVal">${p.fontScale}%</span>
          </div>
          <input id="spFontScaleRange" class="set-range" type="range" min="85" max="115" step="5" value="${p.fontScale}" aria-label="Text size" />
          <div class="set-block-head" style="margin-top:8px;">
            <span class="set-block-title" style="font-size:13.5px;">Line spacing</span>
            <span class="set-block-value">${escapeHtml(LINE_OPTIONS.find((l) => l.id === p.lineSpacing)?.label || 'Normal')}</span>
          </div>
          ${optionGrid('lineSpacing', LINE_OPTIONS, p.lineSpacing)}
        </section>

        <!-- Shape & Layout -->
        <section class="set-block">
          <div class="set-block-head"><span class="set-block-title">Shape &amp; layout</span></div>
          <div class="field-label">Corner style</div>
          ${optionGrid('cornerStyle', CORNER_OPTIONS, p.cornerStyle)}
          <div class="field-label" style="margin-top:6px;">Button shape</div>
          ${optionGrid('btnShape', BTN_OPTIONS, p.btnShape)}
          <div class="field-label" style="margin-top:6px;">Card style</div>
          ${optionGrid('cardStyle', CARD_OPTIONS, p.cardStyle)}
          <div class="field-label" style="margin-top:6px;">Background pattern</div>
          ${optionGrid('pattern', PATTERN_OPTIONS, p.pattern)}
          <div class="field-label" style="margin-top:6px;">Density</div>
          ${optionGrid('density', DENSITY_OPTIONS, p.density)}
          <div class="field-label" style="margin-top:6px;">Book card size</div>
          ${optionGrid('cardSize', CARD_SIZE_OPTIONS, p.cardSize)}
        </section>
      </div>

      <div class="settings-col">
        <!-- Navigation & Bag Background -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Navigation style</span>
            <span class="set-block-value">${escapeHtml(NAV_STYLE_OPTIONS.find((n) => n.id === p.navStyle)?.label || 'Classic')}</span>
          </div>
          ${optionGrid('navStyle', NAV_STYLE_OPTIONS, p.navStyle)}
          <div class="field-label" style="margin-top:8px;">Bag background style</div>
          ${optionGrid('cartBg', CART_BG_OPTIONS, p.cartBg)}
        </section>

        <!-- Motion & Effects -->
        <section class="set-block">
          <div class="set-block-head"><span class="set-block-title">Motion &amp; effects</span></div>
          <div class="field-label">Animations</div>
          ${optionGrid('anim', ANIM_OPTIONS, p.anim)}
          <div class="field-label" style="margin-top:6px;">Glass effect</div>
          ${optionGrid('glass', GLASS_OPTIONS, p.glass)}
          <div class="seg-row" style="margin-top:8px;">
            <button type="button" class="seg-btn ${p.snow === 'on' ? 'is-on' : ''}" data-pref-toggle="snow" aria-pressed="${p.snow === 'on'}">
              Winter snow: ${p.snow === 'on' ? 'On' : 'Off'}
            </button>
            <button type="button" class="seg-btn ${p.bookCursor === 'on' ? 'is-on' : ''}" data-pref-toggle="bookCursor" aria-pressed="${p.bookCursor === 'on'}">
              Book cursor (desktop): ${p.bookCursor === 'on' ? 'On' : 'Off'}
            </button>
          </div>
        </section>

        <!-- Sound & Touch -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Sound on tap</span>
            <span class="set-block-value">${p.sound === 'on' ? 'On' : 'Off'}</span>
          </div>
          <div class="seg-row">
            <button type="button" class="seg-btn ${p.sound === 'on' ? 'is-on' : ''}" data-pref-toggle="sound" aria-pressed="${p.sound === 'on'}">
              Tap sound: ${p.sound === 'on' ? 'On' : 'Off'}
            </button>
          </div>
          <div class="field-label" style="margin-top:6px;">Sound style</div>
          ${optionGrid('soundStyle', SOUND_STYLES, p.soundStyle)}
          <div class="set-block-head" style="margin-top:8px;">
            <span class="field-label">Volume</span>
            <span class="set-block-value" id="spSoundVolVal">${p.soundVol}%</span>
          </div>
          <input id="spSoundVolRange" class="set-range" type="range" min="0" max="100" step="5" value="${p.soundVol}" aria-label="Sound volume" />
          <div class="field-label" style="margin-top:8px;">Touch tap size</div>
          ${optionGrid('tapSize', TAP_SIZES, p.tapSize)}
        </section>

        <!-- Help & Support -->
        <section class="set-block">
          <div class="set-block-head"><span class="set-block-title">Help &amp; Support</span></div>
          <form id="spCallRequestForm" style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="spCallPhone" class="input-control" type="tel" placeholder="10-digit mobile for callback" style="flex:1;min-width:170px;" required />
            <button type="submit" class="btn btn-primary btn-sm">Request a call</button>
          </form>
          ${calls.length > 0 ? `<p class="set-hint">Latest callback request: ${escapeHtml(calls[0].phone)}</p>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            <a class="btn btn-sm" href="${escapeHtml(igLink)}" target="_blank" rel="noopener">Instagram Call</a>
            <a class="btn btn-sm" href="${escapeHtml(igLink)}" target="_blank" rel="noopener">Instagram DM</a>
            <a class="btn btn-sm" href="${escapeHtml(ytLink)}" target="_blank" rel="noopener">Watch on YouTube</a>
            <a class="btn btn-sm btn-ghost" href="${escapeHtml(tgLink)}" target="_blank" rel="noopener">Telegram</a>
            <a class="btn btn-sm btn-ghost" href="mailto:${escapeHtml(email)}">Email</a>
          </div>
        </section>

        <!-- How to Buy -->
        <section class="set-block">
          <div class="set-block-head"><span class="set-block-title">How to Buy</span></div>
          <ol style="margin:0;padding-left:18px;font-size:13px;color:var(--ink-muted);display:flex;flex-direction:column;gap:5px;">
            <li><strong>Choose a book</strong> and add it to your Bag or tap Buy Now.</li>
            <li><strong>Pay by UPI</strong> using the generated QR code or UPI ID.</li>
            <li><strong>Wait for confirmation</strong> — orders are verified and approved quickly.</li>
            <li><strong>Open My Library</strong> to read online or download your unlocked e-book.</li>
          </ol>
        </section>

        <!-- About the Author & Terms -->
        <section class="set-block">
          <div class="set-block-head"><span class="set-block-title">About the Author &amp; Terms</span></div>
          <p style="font-size:13px;color:var(--ink-muted);line-height:1.55;">
            <strong>${escapeHtml(state.settings.brandName || HATKE_CONFIG.brandName)}</strong> is crafted by
            <strong>${escapeHtml(state.settings.creators || HATKE_CONFIG.creators)}</strong> to make coding guides,
            30-day sprint plans, and campus comics practical and affordable from ₹9.
          </p>
          <div>
            <button type="button" class="btn btn-sm btn-ghost" id="spTcToggleBtn" aria-expanded="false">Terms &amp; Conditions</button>
            <div id="spTcContent" hidden style="margin-top:8px;font-size:12.5px;color:var(--ink-muted);line-height:1.5;">
              Digital e-books unlock in My Library after UPI payment verification. Reading notes, ink annotations, bookmarks, and settings are stored in your browser. Contact ${escapeHtml(email)} for file replacements or order support.
            </div>
          </div>
        </section>

        <!-- Reset to Defaults -->
        <section class="set-block">
          <div class="set-block-head">
            <span class="set-block-title">Reset Appearance</span>
            <span class="set-block-value">Restore defaults</span>
          </div>
          <button type="button" class="btn btn-primary" id="spResetDefaultsBtn">Reset All Settings to Defaults</button>
        </section>
      </div>
    </div>
  `;

  document.getElementById('spThemePaperBtn')?.addEventListener('click', () => {
    applyTheme('paper', true);
    setPref('bgTone', getPrefs().bgTone);
    renderSettingsPage();
  });
  document.getElementById('spThemeInkBtn')?.addEventListener('click', () => {
    applyTheme('ink', true);
    setPref('bgTone', getPrefs().bgTone);
    renderSettingsPage();
  });

  host.querySelectorAll('[data-pref-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.prefKey;
      const v = btn.dataset.prefVal;
      setPref(k, v);
      if (k === 'soundStyle') playTap();
      renderSettingsPage();
    });
  });

  host.querySelectorAll('[data-pref-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.prefToggle;
      const nextVal = getPrefs()[k] === 'on' ? 'off' : 'on';
      setPref(k, nextVal);
      if (k === 'sound' && nextVal === 'on') playTap();
      renderSettingsPage();
    });
  });

  const fontRange = document.getElementById('spFontScaleRange');
  const fontVal = document.getElementById('spFontScaleVal');
  fontRange?.addEventListener('input', () => {
    if (fontVal) fontVal.textContent = `${fontRange.value}%`;
    setPref('fontScale', Number(fontRange.value));
  });

  const volRange = document.getElementById('spSoundVolRange');
  const volVal = document.getElementById('spSoundVolVal');
  volRange?.addEventListener('input', () => {
    if (volVal) volVal.textContent = `${volRange.value}%`;
    setPref('soundVol', Number(volRange.value));
  });
  volRange?.addEventListener('change', () => playTap());

  document.getElementById('spCallRequestForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = document.getElementById('spCallPhone')?.value.trim() || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10) {
      showToast('Enter a valid 10-digit mobile number', 'warn');
      return;
    }
    const list = readJson(STORAGE_KEYS.callRequests, []);
    writeJson(STORAGE_KEYS.callRequests, [{ phone: raw, ts: new Date().toISOString() }, ...list].slice(0, 10));
    showToast('Callback request saved! Our team will reach out.', 'success');
    renderSettingsPage();
  });

  document.getElementById('spTcToggleBtn')?.addEventListener('click', (e) => {
    const box = document.getElementById('spTcContent');
    if (!box) return;
    box.hidden = !box.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
  });

  document.getElementById('spResetDefaultsBtn')?.addEventListener('click', () => {
    applyTheme('paper', true);
    resetAllPrefs();
    showToast('All settings reset to Hatke defaults', 'success');
    renderSettingsPage();
  });
}
