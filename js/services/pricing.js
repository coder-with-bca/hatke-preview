// ============================================================================
// HATKE E-BOOKS — PRICING, PICK-3 BUNDLE & COUPON ENGINE
// ============================================================================

import { HATKE_CONFIG } from '../config.js';
import { SAMPLE_COUPONS } from '../data/sample-catalog.js';

export function formatInr(amount) {
  return `₹${Math.max(0, Math.round(Number(amount) || 0))}`;
}

export function validateLocalCoupon(rawCode, amountAfterBundle) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { valid: false, reason: '' };

  const found = SAMPLE_COUPONS.find((c) => c.code === code);
  if (!found) {
    return { valid: false, reason: `Coupon "${code}" is not recognized in demo catalog.` };
  }
  if (amountAfterBundle < found.minOrderInr) {
    return {
      valid: false,
      reason: `Add ${formatInr(found.minOrderInr - amountAfterBundle)} more to unlock ${found.code}.`
    };
  }
  const discountInr =
    found.discountType === 'percent'
      ? Math.floor((amountAfterBundle * found.discountValue) / 100)
      : Math.min(amountAfterBundle, found.discountValue);

  return {
    valid: true,
    code: found.code,
    label: found.label,
    discountInr
  };
}

export function calculateOrderTotals(cartBooks, couponCode = '', customCouponResult = null) {
  const subtotalInr = cartBooks.reduce((sum, b) => sum + (Number(b.priceInr) || 0), 0);
  const mrpTotalInr = cartBooks.reduce((sum, b) => sum + (Number(b.mrpInr) || Number(b.priceInr) || 0), 0);

  const minBooks = HATKE_CONFIG.bundle.minBooks;
  const bundlePct = HATKE_CONFIG.bundle.discountPercent;
  const bundleActive = cartBooks.length >= minBooks;
  const bundleDiscountInr = bundleActive ? Math.floor((subtotalInr * bundlePct) / 100) : 0;

  const afterBundleInr = Math.max(0, subtotalInr - bundleDiscountInr);
  const couponResult =
    customCouponResult || (couponCode ? validateLocalCoupon(couponCode, afterBundleInr) : { valid: false, discountInr: 0 });
  const couponDiscountInr = couponResult.valid ? Math.min(afterBundleInr, couponResult.discountInr || 0) : 0;

  const totalInr = Math.max(0, afterBundleInr - couponDiscountInr);
  const totalSavingsInr = Math.max(0, mrpTotalInr - totalInr);

  return {
    itemCount: cartBooks.length,
    booksNeededForBundle: Math.max(0, minBooks - cartBooks.length),
    bundleActive,
    bundlePercent: bundlePct,
    subtotalInr,
    bundleDiscountInr,
    couponCode: couponResult.valid ? couponResult.code : '',
    couponDiscountInr,
    couponStatus: couponResult,
    totalInr,
    totalSavingsInr
  };
}
