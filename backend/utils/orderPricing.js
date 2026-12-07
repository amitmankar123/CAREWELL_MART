const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Settings = require('../models/Settings');

/**
 * Recomputes an order's money from the database.
 *
 * Everything the client sends about price is ignored: item prices come from the
 * Product collection, the tax rate and COD charge from Settings, and the discount
 * from the Coupon collection. Only the product ids, quantities and sizes are taken
 * from the request. Without this a caller could POST totalAmount: 1 and check out
 * an entire cart for a rupee.
 *
 * The arithmetic mirrors Checkout.jsx exactly, so the figure the customer is shown
 * is the figure they are charged:
 *   subTotal = sum(product.price * quantity)
 *   discount = percentage ? round(subTotal * value / 100) : value   (capped at subTotal)
 *   shipping = 0                       (delivery is priced into the product)
 *   codFee   = COD and enabled ? settings.codCharge : 0
 *   total    = max(0, subTotal - discount + shipping + codFee)
 *   taxAmount is display-only: the price is already tax inclusive.
 *
 * @returns {Promise<{items, subTotal, taxAmount, taxRate, shippingAmount,
 *                    actualShippingAmount, discount, couponCode, totalAmount}>}
 * @throws  {Error} with .statusCode 400 when the cart is unusable
 */
const buildOrderPricing = async ({ items, couponCode, paymentMethod, claimedTotal, context }) => {
    const fail = (message) => {
        const err = new Error(message);
        err.statusCode = 400;
        throw err;
    };

    if (!Array.isArray(items) || items.length === 0) fail('Order items are required.');

    const settings = (await Settings.findOne({ type: 'global' })) || {};
    const taxRate = settings.taxRate ?? 18;
    const actualShippingAmount = settings.deliveryCharge ?? 50;

    // One query for the whole cart rather than one per line.
    const ids = items.map((i) => i.product || i._id).filter(Boolean);
    if (ids.length !== items.length) fail('Every order item must reference a product.');

    const products = await Product.find({ _id: { $in: ids } }).lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    let subTotal = 0;
    const pricedItems = items.map((item) => {
        const id = String(item.product || item._id);
        const product = byId.get(id);
        if (!product) fail('One or more products in your cart are no longer available.');

        // Quantity is the only number the client gets to choose.
        const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
        const price = Number(product.price) || 0;
        subTotal += price * quantity;

        return {
            product: product._id,
            name: product.name,
            price,
            quantity,
            image: product.image,
            size: typeof item.size === 'string' ? item.size : undefined
        };
    });

    // Coupons are re-validated here; a code that is inactive, expired or exhausted
    // earns no discount even if the client claims it applied one.
    let discount = 0;
    let appliedCode = null;
    if (typeof couponCode === 'string' && couponCode.trim()) {
        const code = couponCode.trim().toUpperCase();
        const coupon = await Coupon.findOne({ code, isActive: true });
        const live =
            coupon &&
            new Date(coupon.expiryDate) >= new Date() &&
            !(coupon.usageLimit && coupon.usedCount >= coupon.usageLimit);

        if (live) {
            discount =
                coupon.discountType === 'percentage'
                    ? Math.round(subTotal * (coupon.discountValue / 100))
                    : coupon.discountValue;
            discount = Math.min(Math.max(0, discount), subTotal);
            appliedCode = coupon.code;
        }
    }

    const shippingAmount = 0; // delivery is already priced into the product
    const codFee =
        paymentMethod === 'COD' && settings.isCodEnabled !== false ? settings.codCharge || 0 : 0;

    const totalAmount = Math.max(0, subTotal - discount + shippingAmount + codFee);

    // The client's figure is never used, but when it disagrees with ours that is a
    // tampering attempt worth recording - a proxy rewriting totalAmount in flight
    // leaves exactly this trace. Logged loudly so repeated attempts are visible.
    if (claimedTotal !== undefined && claimedTotal !== null) {
        const claimed = Number(claimedTotal);
        if (Number.isFinite(claimed) && Math.round(claimed * 100) !== Math.round(totalAmount * 100)) {
            console.error(
                `[AMOUNT TAMPERING] ${context || 'order'}: client sent totalAmount=${claimed}, ` +
                `server computed ${totalAmount} from the catalogue. Using the server value.`
            );
        }
    }

    return {
        items: pricedItems,
        subTotal,
        taxAmount: Math.round(subTotal * (taxRate / 100)), // inclusive, shown on the invoice
        taxRate,
        shippingAmount,
        actualShippingAmount,
        discount,
        couponCode: appliedCode,
        totalAmount
    };
};

module.exports = { buildOrderPricing };
