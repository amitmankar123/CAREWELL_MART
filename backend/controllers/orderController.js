const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Razorpay = require('razorpay');
const crypto = require('crypto');

const getFrontendUrl = (req) => {
    // NODE_ENV alone is unreliable (hosts often don't set it), so also fall back to
    // checking the host this request actually arrived on. A payment gateway (HDFC/PayU/
    // PhonePe/Airpay) calling back our live backend is never hitting "localhost" - if we
    // trusted a misconfigured NODE_ENV here, users completing payment in production would
    // get redirected to a dead http://localhost:5173 link instead of the live site.
    const host = req?.get('host') || '';
    const isLocalRequest = host.includes('localhost') || host.includes('127.0.0.1');
    if (process.env.NODE_ENV === 'production' || !isLocalRequest) {
        // Live site = the first non-localhost origin in FRONTEND_URL (the same list CORS uses).
        // Put the canonical host first (e.g. https://www.carewellmart.com) - gateways may
        // whitelist only that exact domain.
        const liveUrl = (process.env.FRONTEND_URL || '')
            .split(',')
            .map(u => u.trim().replace(/\/+$/, ''))
            .find(u => u && !/localhost|127\.0\.0\.1/.test(u));
        if (liveUrl) return liveUrl;
        console.error('FRONTEND_URL has no live (non-localhost) domain - payment redirects will go to localhost. Set it in .env.');
    }
    return process.env.LOCAL_FRONTEND_URL || 'http://localhost:5173';
};

// Builds this backend's own absolute origin for gateway return_url/callbackUrl values.
// Don't trust req.protocol alone - behind a TLS-terminating proxy without "trust proxy"
// configured it always reports 'http', which produces a broken http:// return_url that
// strands the user's browser instead of continuing on to res.redirect(...).
const getBackendOrigin = (req) => {
    const host = req?.get('host') || '';
    const isLocalRequest = host.includes('localhost') || host.includes('127.0.0.1');
    const protocol = isLocalRequest ? req.protocol : 'https';
    return `${protocol}://${host}`;
};

const notificationService = require('../utils/notificationService');
const Notification = require('../models/Notification');
const { buildOrderPricing } = require('../utils/orderPricing');
const { assertServiceable } = require('../utils/serviceZone');


let razorpay;
const getRazorpayInstance = () => {
    if (!razorpay) {
        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            throw new Error('Razorpay Keys are missing in Environment Variables (.env)');
        }
        razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    }
    return razorpay;
};

// Customer: Capture Razorpay Order (Step 1)
exports.captureRazorpayOrder = async (req, res, next) => {
    try {
        const instance = getRazorpayInstance();
        const { orderDetails } = req.body;

        // The charge amount is derived from the cart server-side. Taking it from the
        // request let a caller open a Razorpay order for any sum they liked and then
        // have verify() record a full-price order against that payment.
        const pricing = await buildOrderPricing({
            items: orderDetails?.items,
            couponCode: orderDetails?.couponCode,
            paymentMethod: 'PayNow',
            claimedTotal: orderDetails?.totalAmount,
            context: 'razorpay'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(orderDetails?.shippingAddress?.pincode);

        const options = {
            amount: Math.round(pricing.totalAmount * 100), // convert to paise
            currency: 'INR',
            receipt: `rcpt_${Math.floor(Math.random() * 1000000)}`,
        };

        const order = await instance.orders.create(options);
        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) {
        next(err);
    }
};

// Customer: Verify Razorpay Payment & Save Order (Step 2)
exports.verifyRazorpayPayment = async (req, res, next) => {
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            orderDetails
        } = req.body;

        // Signature Verification
        const generated_signature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + "|" + razorpay_payment_id)
            .digest('hex');

        if (generated_signature !== razorpay_signature) {
            return res.status(400).json({ status: 'error', message: 'Payment verification failed (Invalid Signature)' });
        }

        const pricing = await buildOrderPricing({
            items: orderDetails?.items,
            couponCode: orderDetails?.couponCode,
            paymentMethod: 'PayNow',
            claimedTotal: orderDetails?.totalAmount,
            context: 'razorpay'
        });

        // A valid signature only proves Razorpay processed this payment - it says
        // nothing about how much was paid. Confirm the captured amount matches what
        // this cart is actually worth before recording the order as Completed.
        const rzpOrder = await getRazorpayInstance().orders.fetch(razorpay_order_id);
        if (Math.round(pricing.totalAmount * 100) !== Number(rzpOrder.amount)) {
            console.error(`Razorpay amount mismatch on ${razorpay_order_id}: charged ${rzpOrder.amount} paise, cart is ${Math.round(pricing.totalAmount * 100)} paise`);
            return res.status(400).json({ status: 'error', message: 'Payment amount does not match your order.' });
        }

        // Create Order in DB
        const newOrder = await Order.create({
            user: req.user._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: pricing.totalAmount,
            shippingAddress: orderDetails.shippingAddress,
            paymentStatus: 'Completed',
            paymentMethod: 'PayNow',
            razorpayOrderId: razorpay_order_id,
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature,
            couponApplied: pricing.couponCode
        });

        // Decrement Stock
        for (const item of pricing.items) {
            await Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity } });
        }

        if (pricing.couponCode) {
            await Coupon.findOneAndUpdate({ code: pricing.couponCode }, { $inc: { usedCount: 1 } });
        }

        // NOTIFICATION: Admin - New Prepaid Order
        notificationService.sendToAdmin({
            title: 'New Prepaid Order! 💰',
            body: `${req.user.name} placed a new order for ₹${newOrder.totalAmount} (Razorpay).`,
            data: { type: 'new_order', id: newOrder._id.toString() }
        });

        res.status(201).json({ status: 'success', data: { order: newOrder } });
    } catch (err) {
        next(err);
    }
};

// Customer: Initiate PayU Payment (Hash Generation & Create Pending Order)
exports.initiatePayuPayment = async (req, res, next) => {
    try {
        const { orderDetails } = req.body;

        if (!orderDetails) {
            return res.status(400).json({ status: 'error', message: 'Missing order details' });
        }

        // Prices, discount and total are recomputed from the database; the client's
        // figures are ignored so a tampered cart cannot set its own price.
        const pricing = await buildOrderPricing({
            items: orderDetails.items,
            couponCode: orderDetails.couponCode,
            paymentMethod: 'PayNow',
            claimedTotal: orderDetails.totalAmount,
            context: 'payu'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(orderDetails.shippingAddress?.pincode);

        const key = process.env.PAYU_MERCHANT_KEY;
        const salt = process.env.PAYU_MERCHANT_SALT;
        const txnid = 'txn_' + crypto.randomBytes(8).toString('hex');

        const amount = pricing.totalAmount;
        const firstname = (orderDetails.shippingAddress?.name || req.user.name || 'User').split(' ')[0];
        const email = orderDetails.shippingAddress?.email || req.user.email;
        const phone = orderDetails.shippingAddress?.phone || req.user.phone || '9999999999';
        const productinfo = 'Carewellmart Order';

        // Create Pending Order in DB
        const newOrder = await Order.create({
            user: req.user._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: amount,
            shippingAddress: orderDetails.shippingAddress,
            paymentStatus: 'Pending',
            paymentMethod: 'PayNow',
            payuTransactionId: txnid,
            couponApplied: pricing.couponCode
        });

        // Hash Formula: key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5|udf6|udf7|udf8|udf9|udf10|salt
        const udf1 = newOrder._id.toString();
        const hashString = `${key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|${udf1}||||||||||${salt}`;
        const hash = crypto.createHash('sha512').update(hashString).digest('hex');

        res.status(200).json({
            status: 'success',
            data: { key, txnid, amount, productinfo, firstname, email, phone, udf1, hash, orderId: newOrder._id }
        });
    } catch (err) {
        next(err);
    }
};

// Customer: Verify PayU Payment (Callback)
exports.payuCallback = async (req, res, next) => {
    try {
        const {
            mihpayid, status, txnid, amount, productinfo, firstname, email,
            udf1, hash
        } = req.body;

        const key = process.env.PAYU_MERCHANT_KEY;
        const salt = process.env.PAYU_MERCHANT_SALT;

        // Reverse hash: salt|status|udf10|udf9|udf8|udf7|udf6|udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
        const reverseHashString = `${salt}|${status}||||||||||${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
        const generatedHash = crypto.createHash('sha512').update(reverseHashString).digest('hex');

        if (hash !== generatedHash) {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        }

        const order = await Order.findById(udf1).populate('user');
        if (!order) {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=OrderNotFound`);
        }

        if (status === 'success' && order.paymentStatus !== 'Completed') {
            order.paymentStatus = 'Completed';
            order.payuTransactionId = mihpayid || txnid;
            await order.save();

            // Decrement Stock
            for (const item of order.items) {
                if (item.product) {
                    await Product.findByIdAndUpdate(item.product, { $inc: { stock: -Math.abs(item.quantity || 1) } });
                }
            }

            if (order.couponApplied) {
                await Coupon.findOneAndUpdate({ code: order.couponApplied.toUpperCase() }, { $inc: { usedCount: 1 } });
            }

            // NOTIFICATION
            notificationService.sendToAdmin({
                title: 'New Prepaid Order! 💰',
                body: `${order.user?.name || 'A user'} placed a new order for ₹${order.totalAmount} (PayU).`,
                data: { type: 'new_order', id: order._id.toString() }
            });

            return res.redirect(`${getFrontendUrl(req)}/profile?payment=success&order=${order.orderId}`);
        } else if (status !== 'success') {
            order.paymentStatus = 'Failed';
            await order.save();
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        } else {
            // Already processed
            return res.redirect(`${getFrontendUrl(req)}/profile?payment=success&order=${order.orderId}`);
        }
    } catch (err) {
        console.error('PayU Callback Error:', err);
        return res.redirect(`${getFrontendUrl(req)}/checkout?error=ServerError`);
    }
};

// Customer: Create Order (COD/Legacy flow)
exports.createOrder = async (req, res, next) => {
    try {
        const { shippingAddress } = req.body;

        // Prices, discount and total come from the database, never from the request.
        const pricing = await buildOrderPricing({
            items: req.body.items,
            couponCode: req.body.couponCode,
            paymentMethod: 'COD',
            claimedTotal: req.body.totalAmount,
            context: 'cod'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(shippingAddress?.pincode);

        const newOrder = await Order.create({
            user: req.user._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: pricing.totalAmount,
            shippingAddress,
            paymentMethod: 'COD',
            couponApplied: pricing.couponCode
        });

        // Decrement Stock & Increment Coupon
        for (const item of pricing.items) {
            await Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity } });
        }

        if (pricing.couponCode) {
            await Coupon.findOneAndUpdate({ code: pricing.couponCode }, { $inc: { usedCount: 1 } });
        }

        // NOTIFICATION: Admin - New COD Order
        notificationService.sendToAdmin({
            title: 'New Order Received! 🛍️',
            body: `${req.user.name} has placed a new COD order for ₹${newOrder.totalAmount}.`,
            data: { type: 'new_order', id: newOrder._id.toString() }
        });

        res.status(201).json({ status: 'success', data: { order: newOrder } });
    } catch (err) {
        next(err);
    }
};

// Customer: Get my orders
exports.getMyOrders = async (req, res, next) => {
    try {
        const orders = await Order.find({ user: req.user._id }).sort('-date').lean();
        res.status(200).json({ status: 'success', data: { orders } });
    } catch (err) {
        next(err);
    }
};

// Public/Customer: Track Order
exports.getOrder = async (req, res, next) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId }).populate('user', 'name email phone').lean();
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });
        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) {
        next(err);
    }
};

// Admin: Get all orders
exports.getAllOrders = async (req, res, next) => {
    try {
        const orders = await Order.find().populate('user', 'name email phone').sort('-date').lean();
        res.status(200).json({ status: 'success', data: { orders } });
    } catch (err) {
        next(err);
    }
};

// Admin: Update Status
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const { status, trackingId, paymentStatus } = req.body;
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });

        const oldStatus = order.status;

        // Prevent moving backwards in status
        if (status && status !== oldStatus) {
            const statusFlow = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
            const currentIndex = statusFlow.indexOf(oldStatus);
            const nextIndex = statusFlow.indexOf(status);

            if (nextIndex < currentIndex && status !== 'Cancelled') {
                return res.status(400).json({
                    status: 'error',
                    message: `Cannot change status from ${oldStatus} to ${status}.`
                });
            }

            order.status = status;
            order.statusHistory.push({ status, timestamp: new Date() });

            // NOTIFICATION: User - Order Status Updated
            const title = 'Order Status Update! ✨';
            const body = `Your order ${order.orderId} is now ${status}.`

            notificationService.sendToUser(order.user, {
                title,
                body,
                data: { type: 'order_status', id: order._id.toString() }
            });

            await Notification.create({
                user: order.user,
                title,
                body,
                type: 'order_status',
                data: { orderId: order.orderId, id: order._id.toString() }
            });

        }

        if (trackingId !== undefined) order.trackingId = trackingId;
        if (paymentStatus !== undefined) order.paymentStatus = paymentStatus;

        await order.save();

        // DYNAMIC RESTOCKING: Add back to stock if order is Cancelled
        if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
            try {
                for (const item of order.items) {
                    if (item.product) {
                        await Product.findByIdAndUpdate(
                            item.product,
                            { $inc: { stock: Math.abs(item.quantity || 1) } }
                        );
                    }
                }
            } catch (stockErr) {
                console.error("Restocking failure on cancellation:", stockErr);
            }
        }

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) {
        next(err);
    }
};

// Customer: Request Return/Replacement
exports.requestReturn = async (req, res, next) => {
    try {
        const { returnReason, returnAction, returnImages, refundAccountDetails } = req.body;
        if (!['Refund', 'Replace'].includes(returnAction)) return res.status(400).json({ status: 'error', message: 'Invalid Action' });

        const statusMap = returnAction === 'Replace' ? 'Replacement Requested' : 'Return Requested';
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id, status: 'Delivered' },
            { returnReason, returnAction, returnStatus: statusMap, returnImages: returnImages || [], refundAccountDetails },
            { new: true, runValidators: true }
        );

        if (!order) return res.status(404).json({ status: 'error', message: 'Eligible Delivered Order not found or Unauthorised.' });

        // NOTIFICATION: Admin - New RMA Request
        notificationService.sendToAdmin({
            title: 'New Return Request! ⚠️',
            body: `${req.user.name} requested a ${returnAction} for Order ${order.orderId}.`,
            data: { type: 'rma_request', id: order._id.toString() }
        });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};

// Admin: Process Return/Replacement Status
exports.processReturnUpdate = async (req, res, next) => {
    try {
        const { returnStatus } = req.body;
        const order = await Order.findByIdAndUpdate(req.params.id, { returnStatus }, { new: true, runValidators: true });
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });

        let title = 'Return Status Update! ✨';
        let body = `Your return for order ${order.orderId} is now: ${returnStatus}.`;

        if (returnStatus === 'Return Approved') {
            title = 'Action Required: Refund Details 🏦';
            body = "Please fill your account details for return/refund process.";
        } else if (returnStatus === 'Returned') {
            title = 'Refund Processed! 💰';
            body = `The refund for your order ${order.orderId} has been successfully processed. Check your bank account soon!`;
        }

        // Send Push Notification
        notificationService.sendToUser(order.user, {
            title,
            body,
            data: { type: 'rma_status', id: order._id.toString() }
        });

        // Save In-App Notification
        await Notification.create({
            user: order.user,
            title,
            body,
            type: 'rma_status',
            data: { orderId: order.orderId, id: order._id.toString(), status: returnStatus }
        });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};

// Customer: Update Refund Details (After Approval)
exports.updateRefundDetails = async (req, res, next) => {
    try {
        const { refundAccountDetails } = req.body;
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id, returnStatus: 'Return Approved' },
            { refundAccountDetails },
            { new: true, runValidators: true }
        );

        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found or not in Approved state.' });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};

// Customer: Get my orders
exports.getMyOrders = async (req, res, next) => {
    try {
        const orders = await Order.find({ user: req.user._id }).sort('-date').lean();
        res.status(200).json({ status: 'success', data: { orders } });
    } catch (err) {
        next(err);
    }
};

// Public/Customer: Track Order
exports.getOrder = async (req, res, next) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId }).populate('user', 'name email phone').lean();
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });
        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) {
        next(err);
    }
};

// Admin: Get all orders
exports.getAllOrders = async (req, res, next) => {
    try {
        const orders = await Order.find().populate('user', 'name email phone').sort('-date').lean();
        res.status(200).json({ status: 'success', data: { orders } });
    } catch (err) {
        next(err);
    }
};

// Admin: Update Status
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const { status, trackingId, paymentStatus } = req.body;
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });

        const oldStatus = order.status;

        // Prevent moving backwards in status
        if (status && status !== oldStatus) {
            const statusFlow = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
            const currentIndex = statusFlow.indexOf(oldStatus);
            const nextIndex = statusFlow.indexOf(status);

            if (nextIndex < currentIndex && status !== 'Cancelled') {
                return res.status(400).json({
                    status: 'error',
                    message: `Cannot change status from ${oldStatus} to ${status}.`
                });
            }

            order.status = status;
            order.statusHistory.push({ status, timestamp: new Date() });

            // NOTIFICATION: User - Order Status Updated
            const title = 'Order Status Update! ✨';
            const body = `Your order ${order.orderId} is now ${status}.`

            notificationService.sendToUser(order.user, {
                title,
                body,
                data: { type: 'order_status', id: order._id.toString() }
            });

            await Notification.create({
                user: order.user,
                title,
                body,
                type: 'order_status',
                data: { orderId: order.orderId, id: order._id.toString() }
            });

        }

        if (trackingId !== undefined) order.trackingId = trackingId;
        if (paymentStatus !== undefined) order.paymentStatus = paymentStatus;

        await order.save();

        // DYNAMIC RESTOCKING: Add back to stock if order is Cancelled
        if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
            try {
                for (const item of order.items) {
                    if (item.product) {
                        await Product.findByIdAndUpdate(
                            item.product,
                            { $inc: { stock: Math.abs(item.quantity || 1) } }
                        );
                    }
                }
            } catch (stockErr) {
                console.error("Restocking failure on cancellation:", stockErr);
            }
        }

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) {
        next(err);
    }
};

// Customer: Request Return/Replacement
exports.requestReturn = async (req, res, next) => {
    try {
        const { returnReason, returnAction, returnImages, refundAccountDetails } = req.body;
        if (!['Refund', 'Replace'].includes(returnAction)) return res.status(400).json({ status: 'error', message: 'Invalid Action' });

        const statusMap = returnAction === 'Replace' ? 'Replacement Requested' : 'Return Requested';
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id, status: 'Delivered' },
            { returnReason, returnAction, returnStatus: statusMap, returnImages: returnImages || [], refundAccountDetails },
            { new: true, runValidators: true }
        );

        if (!order) return res.status(404).json({ status: 'error', message: 'Eligible Delivered Order not found or Unauthorised.' });

        // NOTIFICATION: Admin - New RMA Request
        notificationService.sendToAdmin({
            title: 'New Return Request! ⚠️',
            body: `${req.user.name} requested a ${returnAction} for Order ${order.orderId}.`,
            data: { type: 'rma_request', id: order._id.toString() }
        });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};

// Admin: Process Return/Replacement Status
exports.processReturnUpdate = async (req, res, next) => {
    try {
        const { returnStatus } = req.body;
        const order = await Order.findByIdAndUpdate(req.params.id, { returnStatus }, { new: true, runValidators: true });
        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found.' });

        let title = 'Return Status Update! ✨';
        let body = `Your return for order ${order.orderId} is now: ${returnStatus}.`;

        if (returnStatus === 'Return Approved') {
            title = 'Action Required: Refund Details 🏦';
            body = "Please fill your account details for return/refund process.";
        } else if (returnStatus === 'Returned') {
            title = 'Refund Processed! 💰';
            body = `The refund for your order ${order.orderId} has been successfully processed. Check your bank account soon!`;
        }

        // Send Push Notification
        notificationService.sendToUser(order.user, {
            title,
            body,
            data: { type: 'rma_status', id: order._id.toString() }
        });

        // Save In-App Notification
        await Notification.create({
            user: order.user,
            title,
            body,
            type: 'rma_status',
            data: { orderId: order.orderId, id: order._id.toString(), status: returnStatus }
        });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};

// Customer: Update Refund Details (After Approval)
exports.updateRefundDetails = async (req, res, next) => {
    try {
        const { refundAccountDetails } = req.body;
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id, returnStatus: 'Return Approved' },
            { refundAccountDetails },
            { new: true, runValidators: true }
        );

        if (!order) return res.status(404).json({ status: 'error', message: 'Order not found or not in Approved state.' });

        res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
};



// ==============================================================
// Airpay PG v4 (OAuth token + AES-encrypted payload)
//
// This account is provisioned for Airpay's v4 API, NOT the legacy
// `pay/index.php` form post. The v4 contract, per Airpay's official Node kit:
//   key        = md5(username + '~:~' + password)          <- AES-256-CBC key
//   encrypt(x) = ivHex + base64(aes256cbc(x, key, ivHex))  <- iv is 8 random bytes, hex'd
//   checksum   = sha256(<values of payload sorted by key, concatenated> + 'YYYY-MM-DD')
//   privatekey = sha256(secret + '@' + username + ':|:' + password)
// Flow: fetch an OAuth token from kraken, then POST the encrypted order payload to
// pay/v4/index.php?token=<token>.
// ==============================================================

const getAirpayConfig = () => {
    const merchantId = process.env.AIRPAY_MERCHANT_ID;
    const clientId = process.env.AIRPAY_CLIENT_ID;
    const clientSecret = process.env.AIRPAY_CLIENT_SECRET;
    const username = process.env.AIRPAY_USERNAME;
    const password = process.env.AIRPAY_PASSWORD;
    // `secret` is the checksum/private-key salt and is distinct from the OAuth
    // client secret - Airpay issues it as the "API Key" on the merchant dashboard.
    const secret = process.env.AIRPAY_API_KEY;

    if (!merchantId || !clientId || !clientSecret || !username || !password || !secret) {
        throw new Error('Airpay credentials (AIRPAY_MERCHANT_ID / AIRPAY_CLIENT_ID / AIRPAY_CLIENT_SECRET / AIRPAY_USERNAME / AIRPAY_PASSWORD / AIRPAY_API_KEY) are missing in Environment Variables (.env)');
    }

    // AES-256-CBC needs a 32-byte key; md5-hex is exactly 32 ASCII chars.
    const key = crypto.createHash('md5').update(`${username}~:~${password}`).digest('hex');
    return { merchantId, clientId, clientSecret, username, password, secret, key };
};

const airpayEncrypt = (plaintext, key) => {
    const ivHex = crypto.randomBytes(8).toString('hex'); // 16 ASCII chars = 16-byte IV
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key, 'utf-8'), Buffer.from(ivHex));
    const raw = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
    return ivHex + raw.toString('base64');
};

// Airpay prefixes the ciphertext with the 16-char IV it used. (The official kit
// derives the IV from sha256(payload) instead, which cannot round-trip its own
// encrypt() - that is a bug in the sample, not the contract.)
const airpayDecrypt = (payload, key) => {
    const iv = Buffer.from(payload.slice(0, 16));
    const body = Buffer.from(payload.slice(16), 'base64');
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key, 'utf-8'), iv);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
};

// sha256(values sorted by key, concatenated, + today's date)
const airpayChecksum = (payload) => {
    const data = Object.keys(payload).sort().map(k => payload[k]).join('');
    const date = new Date().toISOString().split('T')[0];
    return crypto.createHash('sha256').update(data + date).digest('hex');
};

const airpayPrivateKey = ({ secret, username, password }) =>
    crypto.createHash('sha256').update(`${secret}@${username}:|:${password}`).digest('hex');

// CRC-32 (IEEE 802.3), matching the `crc-32` package Airpay's kit uses to verify
// the ap_securehash on the response.
let CRC_TABLE;
const crc32 = (str) => {
    if (!CRC_TABLE) {
        CRC_TABLE = new Int32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
            CRC_TABLE[n] = c;
        }
    }
    const bytes = Buffer.from(str, 'utf-8');
    let crc = -1;
    for (const b of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ b) & 0xFF];
    return (crc ^ -1) >>> 0;
};

const airpayFetchToken = async ({ merchantId, clientId, clientSecret, key }) => {
    const request = {
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
        merchant_id: merchantId
    };
    const res = await fetch('https://kraken.airpay.co.in/airpay/pay/v4/api/oauth2/token.php', {
        method: 'POST',
        body: new URLSearchParams({
            merchant_id: merchantId,
            encdata: airpayEncrypt(JSON.stringify(request), key),
            checksum: airpayChecksum(request)
        })
    });
    if (!res.ok) throw new Error(`Airpay token endpoint returned HTTP ${res.status}`);

    const body = JSON.parse(await res.text());
    if (!body.response) throw new Error(`Airpay token response missing payload: ${JSON.stringify(body).slice(0, 200)}`);

    const decoded = JSON.parse(airpayDecrypt(body.response, key));
    const token = decoded?.data?.access_token;
    if (!token) throw new Error(`Airpay token request failed: ${decoded?.message || 'no access_token'}`);
    return token;
};

// Customer: Initiate Airpay Payment (v4)
exports.initiateAirpayPayment = async (req, res, next) => {
    try {
        const { orderDetails } = req.body;
        if (!orderDetails) return res.status(400).json({ status: 'error', message: 'Missing order details' });

        const cfg = getAirpayConfig();

        // Prices, discount and total are recomputed from the database; the client's
        // figures are ignored so a tampered cart cannot set its own price.
        const pricing = await buildOrderPricing({
            items: orderDetails.items,
            couponCode: orderDetails.couponCode,
            paymentMethod: 'Airpay',
            claimedTotal: orderDetails.totalAmount,
            context: 'airpay'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(orderDetails.shippingAddress?.pincode);

        const orderid = 'AP_' + crypto.randomBytes(6).toString('hex').toUpperCase();
        const amount = parseFloat(pricing.totalAmount).toFixed(2);

        const buyerEmail = (orderDetails.shippingAddress?.email || req.user?.email || 'user@example.com').trim().toLowerCase();
        const rawPhone = (orderDetails.shippingAddress?.phone || req.user?.phone || '9999999999').replace(/\D/g, '');
        const buyerPhone = rawPhone.length > 10 ? rawPhone.slice(-10) : rawPhone;
        const fullName = (orderDetails.shippingAddress?.name || req.user?.name || 'User').trim();
        const nameParts = fullName.split(' ').filter(p => p.length > 0);
        // Airpay validates both names as alphabetic-only, and the first name as >= 3 chars.
        const clean = (s, fallback) => {
            const v = (s || '').replace(/[^A-Za-z]/g, '');
            return v.length >= 3 ? v : fallback;
        };
        const buyerFirstName = clean(nameParts[0], 'Customer');
        const buyerLastName = clean(nameParts.slice(1).join(''), 'Buyer');

        const newOrder = await Order.create({
            user: req.user?._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: amount,
            shippingAddress: orderDetails.shippingAddress,
            paymentStatus: 'Pending',
            paymentMethod: 'Airpay',
            payuTransactionId: orderid,
            couponApplied: pricing.couponCode
        });

        // Field names follow Airpay's v4 kit exactly - the checksum is computed over
        // these same values, so any change here must stay in sync.
        const payload = {
            buyer_email: buyerEmail,
            buyer_firstname: buyerFirstName,
            buyer_lastname: buyerLastName,
            buyer_address: orderDetails.shippingAddress?.address || 'Address',
            buyer_city: orderDetails.shippingAddress?.city || 'City',
            buyer_state: orderDetails.shippingAddress?.state || 'State',
            buyer_country: 'India',
            amount,
            orderid,
            buyer_phone: buyerPhone,
            buyer_pincode: orderDetails.shippingAddress?.pincode || '000000',
            iso_currency: 'INR',
            currency_code: '356',
            merchant_id: cfg.merchantId
            // NOTE: deliberately no return_url. Airpay accepts the field, but validates
            // its domain against the merchant's registered domain and rejects anything
            // else with "Invalid Return URL - domain does not match merchant registered
            // domain." Only www.saundaryashringar.com passes today; api.saundaryashringar.com
            // (this backend) and the apex are both refused, so sending it breaks checkout
            // outright. The result URL therefore comes from the Airpay dashboard setting.
            // Once api.saundaryashringar.com is registered with Airpay, add:
            //   return_url: `${getBackendOrigin(req)}${req.baseUrl}/airpay/callback`
        };

        const accessToken = await airpayFetchToken(cfg);

        res.status(200).json({
            status: 'success',
            data: {
                url: `https://payments.airpay.co.in/pay/v4/index.php?token=${encodeURIComponent(accessToken)}`,
                merchant_id: cfg.merchantId,
                encdata: airpayEncrypt(JSON.stringify(payload), cfg.key),
                privatekey: airpayPrivateKey(cfg),
                checksum: airpayChecksum(payload),
                orderId: newOrder._id.toString()
            }
        });
    } catch (err) {
        console.error('Airpay Init Error:', err.message);
        next(err);
    }
};

// Airpay posts its result back here as an AES-encrypted `response` field. We decrypt
// it, verify Airpay's CRC-32 ap_securehash over the transaction fields, and only then
// treat the order as paid - the previous handler trusted the raw POST body, so anyone
// could mark any order Completed by hand.
exports.airpayCallback = async (req, res, next) => {
    try {
        const cfg = getAirpayConfig();

        if (!req.body?.response) {
            console.error('Airpay callback: missing encrypted response payload');
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        }

        let txn;
        try {
            txn = JSON.parse(airpayDecrypt(req.body.response, cfg.key))?.data;
        } catch (decErr) {
            console.error('Airpay callback: could not decrypt response -', decErr.message);
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        }
        if (!txn?.orderid) {
            console.error('Airpay callback: decrypted payload had no orderid');
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        }

        // Verify Airpay's signature before trusting anything in the payload.
        let hashData = `${txn.orderid}:${txn.ap_transactionid}:${txn.amount}:${txn.transaction_status}:${txn.message}:${cfg.merchantId}:${cfg.username}`;
        if (req.body.CHMOD === 'upi') hashData += `:${req.body.CUSTOMERVPA}`;

        if (String(crc32(hashData)) !== String(txn.ap_securehash)) {
            console.error(`Airpay callback: securehash mismatch for order ${txn.orderid}`);
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        }

        const order = await Order.findOne({ payuTransactionId: txn.orderid }).populate('user');
        if (!order) return res.redirect(`${getFrontendUrl(req)}/checkout?error=OrderNotFound`);

        // Airpay reports 200 for a successful capture.
        const paid = String(txn.transaction_status) === '200';

        // Never accept a payment for less than the order is worth.
        if (paid && Number(txn.amount) < Number(order.totalAmount)) {
            console.error(`Airpay callback: amount mismatch on ${txn.orderid} - charged ${txn.amount}, order is ${order.totalAmount}`);
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        }

        if (!paid) {
            if (order.paymentStatus !== 'Completed') {
                order.paymentStatus = 'Failed';
                await order.save();
            }
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        }

        // Idempotent: a duplicate callback must not double-decrement stock.
        if (order.paymentStatus !== 'Completed') {
            order.paymentStatus = 'Completed';
            order.payuTransactionId = txn.ap_transactionid || txn.orderid;
            await order.save();

            for (const item of order.items) {
                if (item.product) await Product.findByIdAndUpdate(item.product, { $inc: { stock: -Math.abs(item.quantity || 1) } });
            }
            if (order.couponApplied) {
                await Coupon.findOneAndUpdate({ code: order.couponApplied.toUpperCase() }, { $inc: { usedCount: 1 } });
            }

            notificationService.sendToAdmin({
                title: 'New Prepaid Order! 💰',
                body: `${order.user?.name || 'A user'} placed a new order for ₹${order.totalAmount} (Airpay).`,
                data: { type: 'new_order', id: order._id.toString() }
            });
        }

        return res.redirect(`${getFrontendUrl(req)}/profile?payment=success&order=${order.orderId}`);
    } catch (err) {
        console.error('Airpay Callback Error:', err);
        return res.redirect(`${getFrontendUrl(req)}/checkout?error=ServerError`);
    }
};

// PhonePe PG V2 config, all from .env:
// PHONEPE_MERCHANT_ID, PHONEPE_CLIENT_ID, PHONEPE_CLIENT_SECRET, PHONEPE_CLIENT_VERSION,
// PHONEPE_ENV (SANDBOX | PROD), API_BASE_URL (optional, defaults per env)
const getPhonePeConfig = () => {
    const isProd = ['PROD', 'PRODUCTION'].includes((process.env.PHONEPE_ENV || '').toUpperCase());
    const base = (process.env.API_BASE_URL || (isProd ? 'https://api.phonepe.com' : 'https://api-preprod.phonepe.com')).replace(/\/+$/, '');
    const cfg = {
        merchantId: process.env.PHONEPE_MERCHANT_ID,
        clientId: process.env.PHONEPE_CLIENT_ID,
        clientSecret: process.env.PHONEPE_CLIENT_SECRET || process.env.PHONEPE_SALT_KEY,
        clientVersion: process.env.PHONEPE_CLIENT_VERSION || '1',
        authHost: isProd ? `${base}/apis/identity-manager/v1/oauth/token` : `${base}/apis/pg-sandbox/v1/oauth/token`,
        payHost: isProd ? `${base}/apis/pg/checkout/v2/pay` : `${base}/apis/pg-sandbox/checkout/v2/pay`,
        statusHost: isProd ? `${base}/apis/pg/checkout/v2/order` : `${base}/apis/pg-sandbox/checkout/v2/order`,
    };
    if (!cfg.merchantId || !cfg.clientId || !cfg.clientSecret) {
        throw new Error('PhonePe credentials (PHONEPE_MERCHANT_ID / PHONEPE_CLIENT_ID / PHONEPE_CLIENT_SECRET) are missing in Environment Variables (.env)');
    }
    return cfg;
};

const getPhonePeAccessToken = async (cfg) => {
    const axios = require('axios');
    const authResponse = await axios.post(cfg.authHost, new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        client_version: cfg.clientVersion,
        grant_type: 'client_credentials'
    }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    return authResponse.data.access_token;
};
exports.getPhonePeConfig = getPhonePeConfig;
exports.getPhonePeAccessToken = getPhonePeAccessToken;

// Customer: Initiate PhonePe Payment (PG V2)
exports.initiatePhonePePayment = async (req, res, next) => {
    try {
        const { orderDetails } = req.body;
        if (!orderDetails) return res.status(400).json({ status: 'error', message: 'Missing order details' });

        // Fail before creating an order if PhonePe isn't configured
        const cfg = getPhonePeConfig();

        // Prices, discount and total are recomputed from the database; the client's
        // figures are ignored so a tampered cart cannot set its own price.
        const pricing = await buildOrderPricing({
            items: orderDetails.items,
            couponCode: orderDetails.couponCode,
            paymentMethod: 'PhonePe',
            claimedTotal: orderDetails.totalAmount,
            context: 'phonepe'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(orderDetails.shippingAddress?.pincode);
        const crypto = require('crypto');

        const axios = require('axios');
        const transactionId = 'PP_' + crypto.randomBytes(6).toString('hex').toUpperCase();
        const amount = Math.round(pricing.totalAmount * 100); // paisa

        const Order = require('../models/Order');
        const newOrder = await Order.create({
            user: req.user._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: pricing.totalAmount,
            shippingAddress: orderDetails.shippingAddress,
            paymentStatus: 'Pending',
            paymentMethod: 'PhonePe',
            phonepeTransactionId: transactionId,
            couponApplied: pricing.couponCode
        });

        const callbackUrl = `${getBackendOrigin(req)}${req.baseUrl}/phonepe/callback`;

        // 1. Get OAuth Token
        const accessToken = await getPhonePeAccessToken(cfg);

        // 2. Initiate Payment
        const payload = {
            merchantId: cfg.merchantId,
            merchantOrderId: transactionId,
            merchantUserId: req.user._id.toString(),
            mobileNumber: orderDetails.shippingAddress?.phone || req.user?.phone || '9999999999',
            amount: amount,
            paymentFlow: {
                type: "PG_CHECKOUT",
                message: "Carewellmart Order",
                merchantUrls: {
                    redirectUrl: callbackUrl,
                    serverCallbackUrl: callbackUrl
                }
            }
        };

        const response = await axios.post(cfg.payHost, payload, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `O-Bearer ${accessToken}`
            }
        });

        if (response.data && response.data.redirectUrl) {
            return res.status(200).json({ status: 'success', data: { redirectUrl: response.data.redirectUrl } });
        } else {
            return res.status(400).json({ status: 'error', message: 'PhonePe initialization failed' });
        }
    } catch (err) {
        console.error("PhonePe Init Error:", err.response ? err.response.data : err.message);
        next(err);
    }
};

exports.phonepeCallback = async (req, res, next) => {
    try {
        let txId = req.body?.merchantOrderId || req.body?.transactionId || req.query.merchantOrderId || req.query.transactionId;

        // If it's a S2S callback, response might be base64
        if (req.body?.response) {
            try {
                const decoded = JSON.parse(Buffer.from(req.body.response, 'base64').toString('utf-8'));
                if (decoded && decoded.data && decoded.data.merchantOrderId) {
                    txId = decoded.data.merchantOrderId;
                } else if (decoded && decoded.data && decoded.data.merchantTransactionId) {
                    txId = decoded.data.merchantTransactionId;
                }
            } catch (e) {
                console.error("PhonePe Base64 Decode Error:", e);
            }
        }

        if (!txId) {
            // S2S callback might just be empty return, so we check if there's any JSON body
            if (req.body && req.body.merchantOrderId) {
                txId = req.body.merchantOrderId;
            } else {
                return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
            }
        }

        const Order = require('../models/Order');
        const Product = require('../models/Product');
        const Coupon = require('../models/Coupon');
        const notificationService = require('../utils/notificationService');
        const axios = require('axios');

        const cfg = getPhonePeConfig();

        // 1. Get OAuth Token for Status API
        const accessToken = await getPhonePeAccessToken(cfg);

        // 2. Check Status
        const response = await axios.get(`${cfg.statusHost}/${txId}/status`, {
            headers: {
                'Authorization': `O-Bearer ${accessToken}`
            }
        });

        const statusResponse = response.data;
        const order = await Order.findOne({ phonepeTransactionId: txId }).populate('user');

        if (!order) return res.redirect(`${getFrontendUrl(req)}/checkout?error=OrderNotFound`);

        if (statusResponse && statusResponse.state === 'COMPLETED') {
            if (order.paymentStatus !== 'Completed') {
                order.paymentStatus = 'Completed';
                await order.save();

                for (const item of order.items) {
                    if (item.product) {
                        await Product.findByIdAndUpdate(item.product, { $inc: { stock: -Math.abs(item.quantity || 1) } });
                    }
                }
                if (order.couponApplied) {
                    await Coupon.findOneAndUpdate({ code: order.couponApplied.toUpperCase() }, { $inc: { usedCount: 1 } });
                }

                notificationService.sendToAdmin({
                    title: 'New Prepaid Order! 💰',
                    body: `${order.user?.name || 'A user'} placed a new order for ₹${order.totalAmount} (PhonePe).`,
                    data: { type: 'new_order', id: order._id.toString() }
                });
            }
            return res.redirect(`${getFrontendUrl(req)}/profile?payment=success&order=${order.orderId}`);
        } else {
            if (order.paymentStatus !== 'Completed') {
                order.paymentStatus = 'Failed';
                await order.save();
            }
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        }
    } catch (err) {
        console.error('PhonePe Callback Error:', err.response ? err.response.data : err.message);
        return res.redirect(`${getFrontendUrl(req)}/checkout?error=ServerError`);
    }
};

// ==============================================================
// HDFC SmartGateway Integration (Session API / Basic Auth)
// Docs: https://smartgateway.hdfc.bank.in/docs/smartgateway-api-ref-basicauth
// NOTE: Field names below follow HDFC SmartGateway's published "Session API"
// (Basic Auth) contract. Verify against the live docs / Postman collection in
// your dashboard before going to production - the doc site is a JS SPA that
// could not be fully scraped while implementing this.
// ==============================================================

const getHdfcConfig = () => {
    const apiKey = process.env.HDFC_API_KEY;
    const merchantId = process.env.HDFC_MERCHANT_ID; // bank-assigned merchant identifier
    const paymentPageClientId = process.env.HDFC_PAYMENT_PAGE_CLIENT_ID || merchantId; // used in the /session payload
    const baseUrl = process.env.HDFC_BASE_URL || (process.env.HDFC_ENV === 'PROD' ? 'https://smartgateway.hdfc.bank.in' : 'https://smartgateway.hdfcuat.bank.in');
    if (!apiKey || !merchantId) {
        throw new Error('HDFC SmartGateway credentials (HDFC_API_KEY / HDFC_MERCHANT_ID) are missing in Environment Variables (.env)');
    }
    // Basic Auth: API key as username, blank password
    const authHeader = 'Basic ' + Buffer.from(`${apiKey}:`).toString('base64');
    return { apiKey, merchantId, paymentPageClientId, baseUrl, authHeader };
};

// Customer: Initiate HDFC SmartGateway Payment (Hosted Checkout Session)
exports.initiateHdfcPayment = async (req, res, next) => {
    try {
        const { orderDetails } = req.body;
        if (!orderDetails) return res.status(400).json({ status: 'error', message: 'Missing order details' });

        const { merchantId, paymentPageClientId, baseUrl, authHeader } = getHdfcConfig();

        // Prices, discount and total are recomputed from the database; the client's
        // figures are ignored so a tampered cart cannot set its own price.
        const pricing = await buildOrderPricing({
            items: orderDetails.items,
            couponCode: orderDetails.couponCode,
            paymentMethod: 'HDFC',
            claimedTotal: orderDetails.totalAmount,
            context: 'hdfc'
        });

        // Only pincodes in the admin's Service Locations list can receive orders.
        await assertServiceable(orderDetails.shippingAddress?.pincode);
        const axios = require('axios');
        const crypto = require('crypto');

        const hdfcOrderId = 'HDFC_' + crypto.randomBytes(6).toString('hex').toUpperCase();
        const amount = Number(pricing.totalAmount).toFixed(2); // HDFC expects amount in Rupees (decimal string), not paise

        const newOrder = await Order.create({
            user: req.user._id,
            items: pricing.items,
            subTotal: pricing.subTotal,
            taxAmount: pricing.taxAmount,
            taxRate: pricing.taxRate,
            shippingAmount: pricing.shippingAmount,
            actualShippingAmount: pricing.actualShippingAmount,
            totalAmount: pricing.totalAmount,
            shippingAddress: orderDetails.shippingAddress,
            paymentStatus: 'Pending',
            paymentMethod: 'HDFC',
            hdfcOrderId,
            couponApplied: pricing.couponCode
        });

        const returnUrl = `${getBackendOrigin(req)}${req.baseUrl}/hdfc/callback`;

        const payload = {
            order_id: hdfcOrderId,
            amount,
            currency: 'INR',
            customer_id: req.user._id.toString(),
            customer_email: orderDetails.shippingAddress?.email || req.user.email,
            customer_phone: orderDetails.shippingAddress?.phone || req.user.phone || '9999999999',
            payment_page_client_id: paymentPageClientId,
            action: 'paymentPage',
            return_url: returnUrl,
            description: 'Carewellmart Order'
        };

        const sessionResponse = await axios.post(`${baseUrl}/session`, payload, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authHeader,
                'x-merchantid': merchantId
            }
        });

        const redirectUrl = sessionResponse.data?.payment_links?.web;

        if (redirectUrl) {
            return res.status(200).json({ status: 'success', data: { redirectUrl } });
        } else {
            console.error('HDFC Session Response (no redirect URL):', sessionResponse.data);
            return res.status(400).json({ status: 'error', message: 'HDFC SmartGateway initialization failed' });
        }
    } catch (err) {
        console.error("HDFC Init Error:", err.response ? err.response.data : err.message);
        next(err);
    }
};

// HDFC/Juspay terminal-failure states. Anything NOT in this list and NOT
// CHARGED (e.g. NEW, PENDING_VBV, AUTHORIZING, PENDING, STARTED) is still
// in flight - it must NOT be marked Failed just because it isn't Charged yet.
const HDFC_FAILURE_STATES = ['AUTHORIZATION_FAILED', 'AUTHENTICATION_FAILED', 'JUSPAY_DECLINED', 'VOIDED', 'VOID_INITIATED', 'CANCELLED', 'EXPIRED', 'AUTO_REFUNDED'];

// Shared by both the browser return_url callback and the server-to-server webhook -
// always re-verifies via the Order Status API rather than trusting whatever triggered
// it, and is idempotent (safe to call more than once for the same order).
const finalizeHdfcOrder = async (hdfcOrderId) => {
    const { merchantId, baseUrl, authHeader } = getHdfcConfig();
    const axios = require('axios');

    // Look the order up first: x-customerid is a required header on the Order Status
    // API, and it has to be the same customer_id that was sent when the session was
    // created. It also lets us skip the call entirely for an order we don't hold.
    const order = await Order.findOne({ hdfcOrderId }).populate('user');
    if (!order) return { outcome: 'not_found', order: null };

    const customerId = order.user?._id ? order.user._id.toString() : String(order.user || '');

    // Log the Order Status API exchange. HDFC's security audit asks for these logs as
    // evidence that payment status is confirmed server-side against the bank rather
    // than trusted from the browser redirect. Never log the Authorization header - it
    // carries the API key.
    console.log(`[HDFC Status API] GET ${baseUrl}/orders/${hdfcOrderId} | version: 2023-06-30 | x-merchantid: ${merchantId} | x-customerid: ${customerId}`);

    let statusResponse;
    try {
        statusResponse = await axios.get(`${baseUrl}/orders/${hdfcOrderId}`, {
            headers: {
                'Authorization': authHeader,
                'Content-Type': 'application/json',
                'version': '2023-06-30',
                'x-merchantid': merchantId,
                'x-customerid': customerId
            }
        });
    } catch (err) {
        const errCode = err.response?.data?.error_info?.code;
        console.error(`[HDFC Status API] HTTP ${err.response?.status || 'ERR'} for ${hdfcOrderId} | response: ${JSON.stringify(err.response?.data ?? err.message)}`);
        if (err.response?.status === 404 || errCode === 'RESOURCE_NOT_FOUND') return { outcome: 'not_found', order: null };
        throw err; // genuine connectivity/auth/5xx problem - let the caller's catch handle it
    }

    // Customer contact details are dropped from the logged copy: the reconciliation job
    // re-checks pending orders on a timer, which would otherwise write them out repeatedly.
    const { customer_email, customer_phone, metadata, ...loggable } = statusResponse.data || {};
    console.log(`[HDFC Status API] HTTP ${statusResponse.status} for ${hdfcOrderId} | response: ${JSON.stringify(loggable)}`);

    const status = statusResponse.data?.status;
    console.log(`[HDFC Status API] order_id=${hdfcOrderId} status=${status} status_id=${statusResponse.data?.status_id} amount=${statusResponse.data?.amount} txn_id=${statusResponse.data?.txn_id}`);

    if (status === 'CHARGED') {
        // Re-verify the settled amount against the order before granting it. The order
        // total is already server-computed, but confirming it against what the bank
        // actually captured closes the loop at the callback stage: an order can only be
        // marked paid for the sum the bank says was collected.
        const charged = Number(statusResponse.data?.amount);
        if (Number.isFinite(charged) && charged < Number(order.totalAmount)) {
            console.error(`[HDFC Status API] AMOUNT MISMATCH on ${hdfcOrderId} (order ${order.orderId}): bank captured ${charged}, order total is ${order.totalAmount}. Not marking as paid.`);
            return { outcome: 'amount_mismatch', order };
        }

        // The callback, the webhook and the reconciliation job can all finalize the same
        // order at once. The conditional update lets exactly one of them win, so stock,
        // coupon usage and the admin notification are applied only once.
        const claimed = await Order.updateOne(
            { _id: order._id, paymentStatus: { $ne: 'Completed' } },
            { $set: { paymentStatus: 'Completed' } }
        );
        if (claimed.modifiedCount === 1) {
            order.paymentStatus = 'Completed';
            console.log(`[HDFC Status API] order ${order.orderId} marked Completed | amount ${order.totalAmount} | hdfcOrderId ${hdfcOrderId}`);

            for (const item of order.items) {
                if (item.product) {
                    await Product.findByIdAndUpdate(item.product, { $inc: { stock: -Math.abs(item.quantity || 1) } });
                }
            }
            if (order.couponApplied) {
                await Coupon.findOneAndUpdate({ code: order.couponApplied.toUpperCase() }, { $inc: { usedCount: 1 } });
            }

            notificationService.sendToAdmin({
                title: 'New Prepaid Order! 💰',
                body: `${order.user?.name || 'A user'} placed a new order for ₹${order.totalAmount} (HDFC).`,
                data: { type: 'new_order', id: order._id.toString() }
            });
        }
        return { outcome: 'success', order };
    } else if (HDFC_FAILURE_STATES.includes(status)) {
        const marked = await Order.updateOne(
            { _id: order._id, paymentStatus: 'Pending' },
            { $set: { paymentStatus: 'Failed' } }
        );
        if (marked.modifiedCount === 1) {
            order.paymentStatus = 'Failed';
            console.log(`[HDFC Status API] order ${order.orderId} marked Failed | status ${status} | hdfcOrderId ${hdfcOrderId}`);
        }
        return { outcome: 'failed', order };
    } else {
        // Still in progress (e.g. AUTHORIZING while waiting on UPI/3DS approval) -
        // leave paymentStatus as Pending, don't touch stock/coupons/notifications yet.
        return { outcome: 'pending', order };
    }
};

// Re-checks HDFC orders still marked Pending against the Order Status API. Covers the
// case where the bank charged the customer but neither the browser callback nor the
// webhook reached us (customer closed the tab, webhook dropped) - without this such an
// order stays Pending forever even though the money was collected. Orders younger than
// minAgeMinutes are skipped so the normal callback gets the first chance.
exports.reconcilePendingHdfcOrders = async ({ minAgeMinutes = 5, maxAgeDays = 3 } = {}) => {
    const now = Date.now();
    const pending = await Order.find({
        paymentMethod: 'HDFC',
        paymentStatus: 'Pending',
        hdfcOrderId: { $exists: true, $ne: null },
        createdAt: {
            $lte: new Date(now - minAgeMinutes * 60 * 1000),
            $gte: new Date(now - maxAgeDays * 24 * 60 * 60 * 1000)
        }
    }).select('hdfcOrderId orderId').lean();

    const summary = { checked: pending.length, success: 0, failed: 0, pending: 0, other: 0, errors: 0 };
    for (const { hdfcOrderId, orderId } of pending) {
        try {
            const { outcome } = await finalizeHdfcOrder(hdfcOrderId);
            if (outcome in summary) summary[outcome] += 1; else summary.other += 1;
            if (outcome !== 'pending') console.log(`[HDFC Reconcile] ${orderId} (${hdfcOrderId}) -> ${outcome}`);
        } catch (err) {
            summary.errors += 1;
            console.error(`[HDFC Reconcile] ${orderId} (${hdfcOrderId}) failed: ${err.message}`);
        }
    }
    if (pending.length) console.log(`[HDFC Reconcile] ${JSON.stringify(summary)}`);
    return summary;
};

// Customer: HDFC SmartGateway Callback (return_url) - browser lands here after checkout
exports.hdfcCallback = async (req, res, next) => {
    try {
        const hdfcOrderId = req.body?.order_id || req.query.order_id;
        if (!hdfcOrderId) {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        }

        const { outcome, order } = await finalizeHdfcOrder(hdfcOrderId);

        if (outcome === 'success') {
            return res.redirect(`${getFrontendUrl(req)}/profile?payment=success&order=${order.orderId}`);
        } else if (outcome === 'failed') {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentFailed`);
        } else if (outcome === 'not_found') {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=OrderNotFound`);
        } else if (outcome === 'amount_mismatch') {
            return res.redirect(`${getFrontendUrl(req)}/checkout?error=PaymentVerificationFailed`);
        } else {
            return res.redirect(`${getFrontendUrl(req)}/profile?payment=pending`);
        }
    } catch (err) {
        console.error('HDFC Callback Error:', err.response ? err.response.data : err.message);
        return res.redirect(`${getFrontendUrl(req)}/checkout?error=ServerError`);
    }
};

// HDFC SmartGateway Webhook (server-to-server) - fires on success/refund per HDFC's
// dashboard docs. Protected with HTTP Basic Auth (username/password chosen by us and
// configured in the HDFC dashboard's Webhook Settings screen), NOT by the same
// mechanism as the browser callback. Always re-verifies via the Status API rather
// than trusting the webhook body, since the exact payload shape isn't documented
// anywhere we could confirm - this makes the handler correct even if that shape
// differs from what's guessed below.
exports.hdfcWebhook = async (req, res) => {
    try {
        const authHeader = req.headers['authorization'] || '';
        const expectedUser = process.env.HDFC_WEBHOOK_USERNAME;
        const expectedPass = process.env.HDFC_WEBHOOK_PASSWORD;

        if (!expectedUser || !expectedPass) {
            console.error('HDFC Webhook rejected: HDFC_WEBHOOK_USERNAME/PASSWORD not configured in .env');
            return res.status(401).json({ status: 'error', message: 'Webhook not configured' });
        }

        const crypto = require('crypto');
        const [scheme, encoded] = authHeader.split(' ');
        let authOk = false;
        if (scheme === 'Basic' && encoded) {
            const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
            const sepIndex = decoded.indexOf(':');
            const providedUser = sepIndex >= 0 ? decoded.slice(0, sepIndex) : decoded;
            const providedPass = sepIndex >= 0 ? decoded.slice(sepIndex + 1) : '';
            const userBuf = Buffer.from(providedUser);
            const passBuf = Buffer.from(providedPass);
            const expectedUserBuf = Buffer.from(expectedUser);
            const expectedPassBuf = Buffer.from(expectedPass);
            authOk = userBuf.length === expectedUserBuf.length && passBuf.length === expectedPassBuf.length &&
                crypto.timingSafeEqual(userBuf, expectedUserBuf) && crypto.timingSafeEqual(passBuf, expectedPassBuf);
        }

        if (!authOk) {
            console.error('HDFC Webhook rejected: invalid Basic Auth credentials');
            return res.status(401).json({ status: 'error', message: 'Unauthorized' });
        }

        console.log('[HDFC Webhook] raw body:', JSON.stringify(req.body));

        // Defensive extraction - try the field paths seen across Juspay-style webhook
        // payloads until this is confirmed against a real delivered payload.
        const hdfcOrderId =
            req.body?.order_id ||
            req.body?.content?.order?.order_id ||
            req.body?.data?.order_id ||
            req.body?.order?.order_id;

        if (!hdfcOrderId) {
            console.error('HDFC Webhook: could not find order_id in payload');
            return res.status(400).json({ status: 'error', message: 'order_id not found in payload' });
        }

        const { outcome } = await finalizeHdfcOrder(hdfcOrderId);
        return res.status(200).json({ status: 'success', outcome });
    } catch (err) {
        console.error('HDFC Webhook Error:', err.response ? err.response.data : err.message);
        // Still 200 so HDFC doesn't endlessly retry a request our own bug can't fix by retrying
        return res.status(200).json({ status: 'error', message: 'Internal error, logged for investigation' });
    }
};