// Periodically settles HDFC orders whose callback/webhook never arrived.
// See reconcilePendingHdfcOrders in controllers/orderController.js.
const { reconcilePendingHdfcOrders } = require('../controllers/orderController');

const INTERVAL_MINUTES = Number(process.env.HDFC_RECONCILE_INTERVAL_MINUTES) || 10;

let running = false;

const runOnce = async () => {
    if (running) return; // previous run still going - skip rather than overlap
    running = true;
    try {
        await reconcilePendingHdfcOrders();
    } catch (err) {
        console.error(`[HDFC Reconcile] run failed: ${err.message}`);
    } finally {
        running = false;
    }
};

const startHdfcReconciler = () => {
    if (process.env.HDFC_RECONCILE_DISABLED === 'true') return;
    if (!process.env.HDFC_API_KEY || !process.env.HDFC_MERCHANT_ID) return; // HDFC not configured
    // First run shortly after boot (lets the DB connection settle), then on the interval.
    setTimeout(runOnce, 60 * 1000).unref();
    setInterval(runOnce, INTERVAL_MINUTES * 60 * 1000).unref();
    console.log(`[HDFC Reconcile] scheduled every ${INTERVAL_MINUTES} min`);
};

module.exports = { startHdfcReconciler };
