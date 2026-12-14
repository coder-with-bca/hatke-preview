// ============================================================================
// HATKE E-BOOKS — PRICING, PICK-3 BUNDLE & COUPON ENGINE
// ============================================================================

import { state } from './store.js';

export function formatInr(amount) {
  const n = Number(amount) || 0;
  if (n <= 0) return '₹0';
  return `₹${Math.round(n)}`;
}

export function validateLocalCoupon(rawCode, amountAfterBundle, couponsList = null) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { valid: false, reason: '' };

  const source = Array.isArray(couponsList) ? couponsList : state.coupons || [];
  const found = source.find((c) => String(c.code || '').trim().toUpperCase() === code);

  if (!found) {
    return { valid: false, reason: `Coupon "${code}" is invalid.` };
  }
  if (found.active === false) {
    return { valid: false, reason: `Coupon "${code}" is currently inactive.` };
  }
  if (found.expiryDate) {
    const todayIst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    if (String(found.expiryDate).slice(0, 10) < todayIst) {
      return { valid: false, reason: `Coupon "${code}" has expired.` };
    }
  }
  if (found.usageLimit != null && Number(found.usageLimit) > 0 && Number(found.usedCount || 0) >= Number(found.usageLimit)) {
    return { valid: false, reason: `Coupon "${code}" has reached its usage limit.` };
  }

  const minInr = Number(found.minOrderInr) || 0;
  if (minInr > 0 && amountAfterBundle < minInr) {
    return {
      valid: false,
      reason: `Add ${formatInr(minInr - amountAfterBundle)} more to unlock ${found.code}.`
    };
  }

  const pct = Number(found.discountPercent || (found.discountType === 'percent' ? found.discountValue : 0)) || 0;
  const flat = Number(found.discountType === 'flat' ? found.discountValue : 0) || 0;
  const discountInr =
    found.discountType === 'flat'
      ? Math.min(amountAfterBundle, flat)
      : Math.min(amountAfterBundle, Math.floor((amountAfterBundle * pct) / 100));

  const label = found.label || (found.discountType === 'flat' ? `Flat ${formatInr(flat)} off` : `${pct}% off`);

  return {
    valid: true,
    code: found.code,
    label,
    discountPercent: pct,
    discountInr
  };
}

export function calculateOrderTotals(cartBooks, couponCode = '', customCouponResult = null) {
  const paidBooks = cartBooks.filter((b) => !b.free && Number(b.priceInr) > 0);
  const subtotalInr = paidBooks.reduce((sum, b) => sum + (Number(b.priceInr) || 0), 0);
  const mrpTotalInr = cartBooks.reduce((sum, b) => sum + (Number(b.mrpInr) || Number(b.priceInr) || 0), 0);

  const minBooks = state.settings.bundle?.minBooks || 3;
  const bundlePct = state.settings.bundle?.discountPercent || 25;
  const bundleActive = cartBooks.length >= minBooks;
  const bundleDiscountInr = bundleActive ? Math.floor((subtotalInr * bundlePct) / 100) : 0;

  const afterBundleInr = Math.max(0, subtotalInr - bundleDiscountInr);
  const couponResult =
    customCouponResult ||
    (couponCode ? validateLocalCoupon(couponCode, afterBundleInr) : { valid: false, discountInr: 0 });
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
