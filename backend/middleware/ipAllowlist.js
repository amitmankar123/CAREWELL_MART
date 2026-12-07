// Restricts a route to a fixed set of source IPs - used for payment gateway
// callbacks, which arrive server-to-server from published addresses.
//
// server.js sets `trust proxy` to 1, so req.ip is the real client address taken
// from the X-Forwarded-For entry nginx appends, not nginx's own loopback address.
// This is defence in depth: a callback must still pass the gateway's signature
// check and be re-confirmed through its order query API before an order is paid.

const normalise = (ip) => String(ip || '').replace(/^::ffff:/, '').trim();

const ipAllowlist = (envVar, label) => {
    const allowed = new Set(
        (process.env[envVar] || '')
            .split(',')
            .map(normalise)
            .filter(Boolean)
    );

    return (req, res, next) => {
        // Unconfigured means unrestricted rather than locked out, so a missing env
        // var cannot silently block every payment. Logged so it is noticed.
        if (allowed.size === 0) {
            console.warn(`[${label}] ${envVar} is not set - callback source IP is not being checked`);
            return next();
        }

        const ip = normalise(req.ip);
        if (allowed.has(ip)) return next();

        console.error(`[${label}] callback rejected from unlisted IP ${ip}`);
        return res.status(403).json({ status: 'error', message: 'Forbidden' });
    };
};

module.exports = { ipAllowlist };
