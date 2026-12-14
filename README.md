# Hatke E-books

**Hatke E-books** is a modular, student-first e-book storefront, browser PDF/zine reader, and Supabase-ready admin portal.

> **Status: Initial UI & Architecture Preview**
> All account credentials, UPI IDs, creator credits, and sample e-books are marked as `[PLACEHOLDER]` so you can preview the complete flow locally before connecting your new accounts.

## Quick Local Preview

From the project directory (`hatke-ebooks`):

```powershell
node scripts/dev-server.mjs
```

Then open:
- Storefront: `http://127.0.0.1:4173/`
- Reader Demo: `http://127.0.0.1:4173/reader.html?book=htk-dsa-chai`
- Admin Portal (Sandbox Preview): `http://127.0.0.1:4173/admin.html`

## Modular Structure

```text
hatke-ebooks/
├── index.html                        # Storefront shell
├── reader.html                       # In-browser PDF & sample reader
├── admin.html                        # Dedicated Admin Portal
├── styles/
│   ├── tokens.css                    # Design tokens (Paper Light & Ink Dark)
│   ├── base.css                      # Reset, typography & button primitives
│   ├── storefront.css                # Hero, catalog grid, drawers & modals
│   ├── reader.css                    # Reader controls, themes & page scrubber
│   └── admin.css                     # Admin layout, tables & status badges
├── js/
│   ├── config.js                     # [PLACEHOLDER] brand, Supabase & UPI config
│   ├── app.js                        # Storefront bootstrapper
│   ├── reader.js                     # PDF.js + local interactive sample reader
│   ├── admin.js                      # Admin auth & sandbox dashboard
│   ├── data/sample-catalog.js        # [PLACEHOLDER] starter catalog & coupons
│   ├── services/
│   │   ├── store.js                  # State store (cart, wishlist, library tokens)
│   │   ├── pricing.js                # Pick-3 bundle & coupon calculations
│   │   ├── qr.js                     # Pure-JS ISO-18004 QR SVG & UPI deep link
│   │   └── supabase-client.js        # Supabase REST/RPC adapter + local fallback
│   ├── utils/
│   │   ├── dom.js                    # Escaping, focus trap & toast helpers
│   │   └── cover-art.js              # Procedural editorial SVG book covers
│   └── components/
│       ├── hero.js                   # Interactive 3-book stacked showcase
│       ├── catalog.js                # Collections, Pick-3 builder & book grid
│       ├── modals.js                 # Detail, Cart, Wishlist, Checkout & Library
│       └── reviews.js                # Verified student reviews & submission
├── supabase/
│   ├── schema.sql                    # Relational catalog, purchases, RLS & RPCs
│   └── functions/send-purchase-telegram/index.ts
└── scripts/
    ├── dev-server.mjs                # Zero-dependency local preview server
    └── test-qr.mjs                   # Pure-JS QR generator verification script
```

## Pending Account Placeholders (Replace Before Launch)

Update `js/config.js` and `supabase/schema.sql` once your new accounts are ready:
1. **New Gmail**: Support & Admin email (`[PLACEHOLDER_SUPPORT_EMAIL]`)
2. **New GitHub Repo**: Repo & GitHub Pages URL (`[PLACEHOLDER_GITHUB_REPO]`)
3. **New Supabase Project**: `supabaseUrl`, `supabaseAnonKey`, Storage buckets (`covers`, `samples`, `ebooks-private`)
4. **UPI ID**: Merchant/Creator UPI ID (`[PLACEHOLDER_UPI_ID]`)
5. **Creator Name(s)**: Author/brand credits (`[PLACEHOLDER_CREATORS]`)
6. **Real E-book Catalog**: Upload covers/samples/PDFs to Supabase Storage and replace `sample-catalog.js` data via Admin.
