const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');

const TZ = 'Asia/Kolkata';
const IST_OFFSET = '+05:30';
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Same rule as the Total Revenue KPI: money actually received.
const REVENUE_MATCH = {
    status: { $ne: 'Cancelled' },
    paymentStatus: { $ne: 'Refunded' },
    $or: [
        { paymentStatus: 'Completed' },
        { paymentMethod: 'COD', status: 'Delivered' }
    ]
};

// Calendar dates are handled as 'YYYY-MM-DD' strings in IST.
const todayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const addDays = (key, n) => new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

exports.getDashboardStats = async (req, res, next) => {
    try {
        // Online orders are saved before the customer pays, so an abandoned or failed
        // payment leaves a 'Processing' order behind. Only COD orders and paid online
        // orders are real orders the store has to fulfil.
        const realOrder = { $or: [{ paymentMethod: 'COD' }, { paymentStatus: 'Completed' }] };

        // Money actually received: paid online orders, plus COD orders once delivered
        // (cash collected) or marked paid by an admin. Cancelled and refunded orders are excluded.
        const revenueMatch = REVENUE_MATCH;

        // Order Status breakdown for the last 30 days. Each order lands in exactly one
        // bucket so the percentages add up to 100. Online orders whose payment failed
        // were never placed, so they are left out.
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const orderStatusAgg = Order.aggregate([
            { $match: { createdAt: { $gte: thirtyDaysAgo } } },
            {
                $project: {
                    bucket: {
                        $switch: {
                            branches: [
                                { case: { $eq: ['$returnStatus', 'Returned'] }, then: 'Returned' },
                                { case: { $eq: ['$status', 'Cancelled'] }, then: 'Cancelled' },
                                { case: { $eq: ['$status', 'Delivered'] }, then: 'Delivered' },
                                { case: { $eq: ['$status', 'Shipped'] }, then: 'Shipped' },
                                {
                                    case: { $or: [{ $eq: ['$paymentMethod', 'COD'] }, { $eq: ['$paymentStatus', 'Completed'] }] },
                                    then: 'Processing'
                                },
                                // Online order still waiting for the customer's payment.
                                { case: { $eq: ['$paymentStatus', 'Pending'] }, then: 'Pending' }
                            ],
                            default: null
                        }
                    }
                }
            },
            { $match: { bucket: { $ne: null } } },
            { $group: { _id: '$bucket', count: { $sum: 1 } } }
        ]);

        const [totalUsers, totalOrders, pendingOrders, totalProducts, revenueAgg, statusRows] = await Promise.all([
            User.countDocuments({ role: 'customer' }),
            Order.countDocuments(),
            Order.countDocuments({ status: 'Processing', ...realOrder }),
            Product.countDocuments(),
            Order.aggregate([
                { $match: revenueMatch },
                { $group: { _id: null, total: { $sum: '$totalAmount' } } }
            ]),
            orderStatusAgg
        ]);

        const totalRevenue = Math.round(revenueAgg[0]?.total || 0);

        const orderStatus = { Delivered: 0, Shipped: 0, Processing: 0, Pending: 0, Cancelled: 0, Returned: 0 };
        statusRows.forEach(({ _id, count }) => { orderStatus[_id] = count; });

        res.status(200).json({
            status: 'success',
            data: {
                totalUsers,
                totalOrders,
                pendingOrders,
                totalProducts,
                totalRevenue: `₹${totalRevenue.toLocaleString('en-IN')}`,
                orderStatus
            }
        });
    } catch (err) {
        next(err);
    }
};

// Turns ?range=week | month | year | custom (&from=YYYY-MM-DD&to=YYYY-MM-DD) into
// IST calendar dates. week/month -> per day; year -> per month;
// custom -> per day up to 92 days, per month beyond that.
const resolveRange = (query) => {
    const range = query.range || 'month';
    const today = todayKey();
    let from;
    let to = today;
    let granularity = 'day';

    if (range === 'week') {
        from = addDays(today, -6);
    } else if (range === 'month') {
        from = addDays(today, -29);
    } else if (range === 'year') {
        granularity = 'month';
        const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
        d.setUTCMonth(d.getUTCMonth() - 11);
        from = d.toISOString().slice(0, 10);
    } else if (range === 'custom') {
        const { from: qFrom, to: qTo } = query;
        if (!DATE_RE.test(qFrom || '') || !DATE_RE.test(qTo || '') || isNaN(Date.parse(qFrom)) || isNaN(Date.parse(qTo))) {
            return { error: 'Pick a valid start and end date.' };
        }
        from = qFrom;
        to = qTo > today ? today : qTo;
        if (from > to) return { error: 'Start date must be before end date.' };
        if (daysBetween(from, to) > 366 * 5) return { error: 'Custom range can be at most 5 years.' };
        if (daysBetween(from, to) > 92) granularity = 'month';
    } else {
        return { error: 'Unknown range.' };
    }

    return {
        range,
        from,
        to,
        granularity,
        createdAt: {
            $gte: new Date(`${from}T00:00:00${IST_OFFSET}`),
            $lt: new Date(`${addDays(to, 1)}T00:00:00${IST_OFFSET}`)
        }
    };
};

// Revenue chart for the selected range.
exports.getRevenueTrend = async (req, res, next) => {
    try {
        const r = resolveRange(req.query);
        if (r.error) return res.status(400).json({ status: 'error', message: r.error });
        const { range, from, to, granularity } = r;

        const format = granularity === 'day' ? '%Y-%m-%d' : '%Y-%m';
        const rows = await Order.aggregate([
            {
                $match: {
                    ...REVENUE_MATCH,
                    createdAt: r.createdAt
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format, date: '$createdAt', timezone: TZ } },
                    revenue: { $sum: '$totalAmount' }
                }
            }
        ]);
        const byKey = Object.fromEntries(rows.map(r => [r._id, r.revenue]));

        // One point per day/month, including empty ones, so the line is continuous.
        const points = [];
        if (granularity === 'day') {
            for (let k = from; k <= to; k = addDays(k, 1)) {
                points.push({ _id: k, revenue: Math.round(byKey[k] || 0) });
            }
        } else {
            const d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
            while (d.toISOString().slice(0, 7) <= to.slice(0, 7)) {
                const k = d.toISOString().slice(0, 7);
                points.push({ _id: k, revenue: Math.round(byKey[k] || 0) });
                d.setUTCMonth(d.getUTCMonth() + 1);
            }
        }

        res.status(200).json({
            status: 'success',
            data: {
                range,
                granularity,
                from,
                to,
                total: points.reduce((sum, p) => sum + p.revenue, 0),
                points
            }
        });
    } catch (err) {
        next(err);
    }
};

// Best sellers for the selected range, by units sold. Counts orders that were really
// placed (COD, or paid online) and leaves out cancelled and returned ones.
exports.getTopProducts = async (req, res, next) => {
    try {
        const r = resolveRange(req.query);
        if (r.error) return res.status(400).json({ status: 'error', message: r.error });
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 20);

        const products = await Order.aggregate([
            {
                $match: {
                    createdAt: r.createdAt,
                    status: { $ne: 'Cancelled' },
                    returnStatus: { $ne: 'Returned' },
                    paymentStatus: { $ne: 'Refunded' },
                    $or: [{ paymentMethod: 'COD' }, { paymentStatus: 'Completed' }]
                }
            },
            { $unwind: '$items' },
            {
                $group: {
                    _id: '$items.product',
                    unitsSold: { $sum: '$items.quantity' },
                    revenue: { $sum: { $multiply: ['$items.quantity', { $ifNull: ['$items.price', 0] }] } },
                    orders: { $addToSet: '$_id' },
                    name: { $last: '$items.name' },
                    image: { $last: '$items.image' }
                }
            },
            { $sort: { unitsSold: -1, revenue: -1 } },
            { $limit: limit },
            { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
            { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    _id: 1,
                    unitsSold: 1,
                    revenue: { $round: ['$revenue', 0] },
                    orderCount: { $size: '$orders' },
                    // Prefer the live product; fall back to what the order saved if it was deleted.
                    name: { $ifNull: ['$product.name', '$name'] },
                    image: { $ifNull: ['$product.image', '$image'] },
                    category: '$product.category',
                    stock: '$product.stock'
                }
            }
        ]);

        res.status(200).json({
            status: 'success',
            data: { range: r.range, from: r.from, to: r.to, products }
        });
    } catch (err) {
        next(err);
    }
};

exports.getFinanceStats = async (req, res, next) => {
    try {
        const stats = await Order.aggregate([
            {
                $group: {
                    _id: '$paymentStatus',
                    total: { $sum: '$totalAmount' },
                    count: { $sum: 1 }
                }
            }
        ]);

        const recentTransactions = await Order.find()
            .populate('user', 'name')
            .sort('-createdAt')
            .limit(10)
            .select('orderId user totalAmount paymentStatus createdAt');

        res.status(200).json({
            status: 'success',
            data: {
                stats,
                recentTransactions
            }
        });
    } catch (err) {
        next(err);
    }
};
