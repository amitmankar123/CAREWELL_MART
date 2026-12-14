/**
 * A coupon's expiry date is the last day it can be used.
 *
 * The admin picks a date (e.g. 2026-12-31), which is stored as midnight UTC, i.e.
 * 05:30 IST on that day. Comparing that instant with "now" killed the coupon at
 * 05:30 in the morning of its last day. Instead a coupon stays valid until the end
 * of its expiry day in India time (23:59:59.999 IST).
 */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The last moment (as a Date) at which a coupon with this expiryDate is valid. */
const couponValidUntil = (expiryDate) => {
    const t = new Date(expiryDate).getTime();
    if (!Number.isFinite(t)) return new Date(NaN);
    // Start of the IST day that contains the stored instant, plus one day, minus 1 ms.
    const istDayStart = Math.floor((t + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
    return new Date(istDayStart + DAY_MS - 1);
};

const isCouponExpired = (coupon, now = new Date()) => {
    const until = couponValidUntil(coupon?.expiryDate);
    return !(until.getTime() >= now.getTime());
};

module.exports = { couponValidUntil, isCouponExpired, DAY_MS };
