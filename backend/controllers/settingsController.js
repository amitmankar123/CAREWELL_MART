const Settings = require('../models/Settings');
const { syncAllProductPrices } = require('../utils/priceHelper');

// A gateway is only offered at checkout when it's switched on in the admin panel
// AND its credentials are present in .env - otherwise customers would pick it and fail.
const gatewayConfigured = () => {
    const e = process.env;
    return {
        isPhonepeEnabled: !!(e.PHONEPE_MERCHANT_ID && e.PHONEPE_CLIENT_ID && (e.PHONEPE_CLIENT_SECRET || e.PHONEPE_SALT_KEY)),
        isRazorpayEnabled: !!(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET),
        isPayuEnabled: !!(e.PAYU_MERCHANT_KEY && e.PAYU_MERCHANT_SALT),
        isAirpayEnabled: !!(e.AIRPAY_MERCHANT_ID && e.AIRPAY_CLIENT_ID && e.AIRPAY_CLIENT_SECRET),
        isHdfcEnabled: !!(e.HDFC_API_KEY && e.HDFC_MERCHANT_ID),
        isDeekpayEnabled: !!(e.DEEKPAY_MERCHANT_ID && e.DEEKPAY_MERCHANT_KEY),
    };
};

exports.getSettings = async (req, res) => {
    try {
        let settings = await Settings.findOne({ type: 'global' });
        if (!settings) {
            settings = await Settings.create({ type: 'global' });
        }
        const out = settings.toObject();
        for (const [key, configured] of Object.entries(gatewayConfigured())) {
            out[key] = Boolean(out[key]) && configured;
        }
        res.json({ status: 'success', data: { settings: out } });
    } catch (err) {
        res.status(500).json({ status: 'error', message: err.message });
    }
};

exports.updateSettings = async (req, res) => {
    try {
        const {
            taxRate,
            deliveryCharge,
            freeDeliveryThreshold,
            estDeliveryDays,
            shippingPartner,
            trackingUrl,
            supportContact,
            isCodEnabled,
            codCharge,
            isPayuEnabled,
            isAirpayEnabled,
            isPhonepeEnabled,
            isRazorpayEnabled,
            isHdfcEnabled,
            isDeekpayEnabled
        } = req.body;

        // Fetch current settings to check if delivery charge changed
        const oldSettings = await Settings.findOne({ type: 'global' });
        const chargeChanged = oldSettings && deliveryCharge !== undefined && oldSettings.deliveryCharge !== deliveryCharge;

        const settings = await Settings.findOneAndUpdate(
            { type: 'global' },
            {
                taxRate,
                deliveryCharge,
                freeDeliveryThreshold,
                estDeliveryDays,
                shippingPartner,
                trackingUrl,
                supportContact,
                isCodEnabled,
                codCharge,
                isPayuEnabled,
                isAirpayEnabled,
                isPhonepeEnabled,
                isRazorpayEnabled,
                isHdfcEnabled,
                isDeekpayEnabled,
                updatedBy: req.user?._id
            },
            { new: true, upsert: true }
        );

        // If shipping charge changed, sync all products
        if (chargeChanged) {
            console.log(`Logistics change detected: Syncing products...`);
            await syncAllProductPrices();
        }

        res.json({ status: 'success', data: { settings } });
    } catch (err) {
        res.status(500).json({ status: 'error', message: err.message });
    }
};
