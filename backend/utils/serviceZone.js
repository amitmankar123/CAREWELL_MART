const Location = require('../models/Location');

/**
 * Service zone = the pincodes an admin has added under Service Locations and
 * left marked Serviceable (isActive). Only those pincodes can receive orders;
 * with no pincodes added, nothing is deliverable.
 */
const findServiceableLocation = async (pincode) => {
    const pin = String(pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) return null;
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
    const location = await findServiceableLocation(pin);
    if (!location) {
        const err = new Error(`Sorry, we do not deliver to pincode ${pin} yet.`);
        err.statusCode = 400;
        throw err;
    }
    return location;
};

module.exports = { findServiceableLocation, assertServiceable };
