const Location = require('../models/Location');

// Temporarily disabled: flip to true to re-enable admin Service Locations restrictions.
const SERVICE_ZONE_ENABLED = false;

/**
 * Service zone = the pincodes an admin has added under Service Locations and
 * left marked Serviceable (isActive). When SERVICE_ZONE_ENABLED is false, any
 * valid 6-digit pincode is accepted as serviceable.
 */
const findServiceableLocation = async (pincode) => {
    const pin = String(pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) return null;
    if (!SERVICE_ZONE_ENABLED) return { pincode: pin, isActive: true };
    return Location.findOne({ pincode: pin, isActive: true }).lean();
};

/** Throws a 400 error unless the shipping pincode is inside the service zone. */
const assertServiceable = async (pincode) => {
    const pin = String(pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) {
        const err = new Error('Please enter a valid 6-digit delivery pincode.');
        err.statusCode = 400;
        throw err;
    }
    if (!SERVICE_ZONE_ENABLED) return { pincode: pin, isActive: true };
    const location = await findServiceableLocation(pin);
    if (!location) {
        const err = new Error(`Sorry, we do not deliver to pincode ${pin} yet.`);
        err.statusCode = 400;
        throw err;
    }
    return location;
};

module.exports = { findServiceableLocation, assertServiceable, SERVICE_ZONE_ENABLED };
