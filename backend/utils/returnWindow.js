const Product = require('../models/Product');

const DAY_MS = 24 * 60 * 60 * 1000;

// When the order was delivered: the 'Delivered' entry of its status history.
// Very old orders may lack that entry; for them the last update is the best guess.
const getDeliveredAt = (order) => {
    const entry = (order.statusHistory || []).filter((s) => s.status === 'Delivered').pop();
    if (entry?.timestamp) return new Date(entry.timestamp);
    if (order.status === 'Delivered' && order.updatedAt) return new Date(order.updatedAt);
    return null;
};

// Orders placed before return windows existed have no copy on their items:
// for those items the product's current setting is used.
const loadLegacyWindows = async (orders) => {
    const ids = new Set();
    for (const order of orders) {
        for (const item of order.items || []) {
            if (item.returnWindowDays === undefined && item.product) ids.add(String(item.product._id || item.product));
        }
    }
    if (ids.size === 0) return new Map();
    const products = await Product.find({ _id: { $in: [...ids] } }).select('returnWindowDays').lean();
    return new Map(products.map((p) => [String(p._id), p.returnWindowDays]));
};

// A return refunds the whole order, so every item must be returnable and the
// shortest window among them applies. null means the order cannot be returned.
const getOrderWindowDays = (order, legacyWindows = new Map()) => {
    const items = order.items || [];
    if (items.length === 0) return null;
    let shortest = Infinity;
    for (const item of items) {
        const days = item.returnWindowDays !== undefined
            ? item.returnWindowDays
            : legacyWindows.get(String(item.product?._id || item.product));
        if (!(days > 0)) return null;
        shortest = Math.min(shortest, days);
    }
    return shortest;
};

/**
 * Whether the customer can request a return for this order right now.
 * Returns { eligible, windowDays, deadline, reason }.
 */
const getReturnEligibility = (order, legacyWindows, now = new Date()) => {
    const windowDays = getOrderWindowDays(order, legacyWindows);
    const result = { eligible: false, windowDays, deadline: null, reason: null };

    if (order.returnStatus && order.returnStatus !== 'Not Requested') {
        result.reason = 'A return has already been requested for this order.';
        return result;
    }
    if (order.status !== 'Delivered') {
        result.reason = 'Only delivered orders can be returned.';
        return result;
    }
    if (!windowDays) {
        result.reason = 'Returns are not available for this order.';
        return result;
    }
    const deliveredAt = getDeliveredAt(order);
    if (!deliveredAt) {
        result.reason = 'Delivery date not found for this order.';
        return result;
    }
    result.deadline = new Date(deliveredAt.getTime() + windowDays * DAY_MS);
    if (now > result.deadline) {
        result.reason = `The ${windowDays}-day return window for this order has closed.`;
        return result;
    }
    result.eligible = true;
    return result;
};

module.exports = { getDeliveredAt, loadLegacyWindows, getOrderWindowDays, getReturnEligibility };
