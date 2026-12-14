// Online payments leave the site (PhonePe, HDFC, PayU, Airpay) and come back to
// /profile?payment=success. Checkout notes here, just before leaving, whether the
// cart was what got paid for, so the cart is emptied only after a successful payment
// and never for a one-item "Buy now" order.
const KEY = 'cwm_cart_paid_pending';

export const markCartForPaidOrder = (isBuyNow) => {
  try {
    if (isBuyNow) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, '1');
  } catch { /* storage unavailable: the cart simply stays */ }
};

/** True once per successful payment of the cart; clears the note. */
export const takeCartPaidNote = () => {
  try {
    const marked = sessionStorage.getItem(KEY) === '1';
    sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
};
