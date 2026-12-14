const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Settings = require('../models/Settings');
const { resolveLineVariant, comboName } = require('./variants');
const { isCouponExpired } = require('./couponExpiry');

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
 *   subTotal = sum(unitPrice * quantity), unitPrice = the chosen variant's price
 *              (Size × Pack × Colour) for a variant product, else the chosen
 *              size's price from product.sizePrices, else product.price
 *   discount = percentage ? round(subTotal * value / 100) : value   (capped at subTotal)
 *   shipping = 0                       (delivery is priced into the product)
 *   codFee   = COD and enabled ? settings.codCharge : 0
 *   total    = max(0, subTotal - discount + shipping + codFee)
 *   taxAmount = round((subTotal - discount) × rate / (100 + rate)), display-only:
 *              the GST already inside the tax-inclusive price.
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
        // A draft/archived or hidden product is off sale, even if it is still in an old cart.
        if (!product || (product.status && product.status !== 'active') || product.isVisible === false) {
            fail(`${product ? product.name : 'One or more products in your cart'} is no longer available. Please remove it from your cart.`);
        }

        // Quantity is the only number the client gets to choose.
        const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));

        const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
        let size = pick(item.size);

        // A variant product (packs and/or colours) prices every Size × Pack ×
        // Colour combination separately and keeps stock per combination.
        const { variant, pack } = resolveLineVariant(
            product,
            { size, pack: pick(item.pack), color: pick(item.color) },
            fail
        );

        let price;
        if (variant) {
            if (!(variant.stock >= quantity)) {
                const what = `${product.name} (${comboName(variant.size, variant.pack, variant.color)})`;
                fail(variant.stock > 0
                    ? `Only ${variant.stock} left of ${what}. Please lower the quantity.`
                    : `${what} is out of stock. Please remove it from your cart.`);
            }
            price = Number(variant.price) || 0;
            size = variant.size || undefined;
        } else {
            // A sized product may price each size differently (product.sizePrices);
            // a size without its own price falls back to the main price.
            const sizes = Array.isArray(product.sizes) ? product.sizes : [];
            if (sizes.length > 0 && !size) {
                fail(`Please choose a size for ${product.name}.`);
            }
            if (size && sizes.length > 0 && !sizes.includes(size)) {
                fail(`Size ${size} is no longer available for ${product.name}. Please remove it from your cart and choose again.`);
            }
            // Stock of a product without variants is one total for all its sizes.
            const stock = Number(product.stock) || 0;
            if (stock < quantity) {
                fail(stock > 0
                    ? `Only ${stock} left of ${product.name}. Please lower the quantity.`
                    : `${product.name} is out of stock. Please remove it from your cart.`);
            }
            const sizeEntry = size && Array.isArray(product.sizePrices)
                ? product.sizePrices.find((sp) => sp.size === size)
                : null;
            price = Number(sizeEntry ? sizeEntry.price : product.price) || 0;
        }
        subTotal += price * quantity;

        return {
            product: product._id,
            name: product.name,
            price,
            quantity,
            // A pack's own photo, so the order shows the pack that was bought.
            image: (pack && pack.images && pack.images[0]) || product.image,
            size,
            pack: variant ? variant.pack || undefined : undefined,
            packCount: pack ? pack.count : undefined,
            color: variant ? variant.color || undefined : undefined,
            returnWindowDays: product.returnWindowDays > 0 ? product.returnWindowDays : null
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
            !isCouponExpired(coupon) &&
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
        // Prices already include GST, so the tax is the part inside the amount
        // paid for goods: 1000 at 18% holds 1000 × 18/118 = 153, not 180.
        taxAmount: Math.round((subTotal - discount) * taxRate / (100 + taxRate)),
        taxRate,
        shippingAmount,
        actualShippingAmount,
        discount,
        couponCode: appliedCode,
        totalAmount
    };
};

module.exports = { buildOrderPricing };
