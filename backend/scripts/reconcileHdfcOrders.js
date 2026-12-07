// One-off run of the HDFC reconciliation job, for orders older than the job's normal
// 3-day window. Re-verifies every Pending HDFC order with the Order Status API and
// marks it Completed / Failed to match what the bank reports.
// Usage (from backend/): node scripts/reconcileHdfcOrders.js [maxAgeDays=30]
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const { reconcilePendingHdfcOrders } = require('../controllers/orderController');

const run = async () => {
    try {
        const maxAgeDays = Number(process.argv[2]) || 30;
        await mongoose.connect(process.env.MONGODB_URI);
        const summary = await reconcilePendingHdfcOrders({ minAgeMinutes: 5, maxAgeDays });
        console.log(`Done (last ${maxAgeDays} days):`, summary);
        await mongoose.disconnect();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

run();
