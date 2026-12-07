const dns = require('dns');
const mongoose = require('mongoose');

// On some Windows networks (e.g. when the router hands out an IPv6 link-local
// DNS server like fe80::1), Node can't read the system DNS config and falls back
// to 127.0.0.1, which breaks the SRV lookup for mongodb+srv:// URIs
// (querySrv ECONNREFUSED). If Node only has a loopback resolver, use public DNS.
const ensureUsableDns = () => {
    const servers = dns.getServers();
    const onlyLoopback = servers.length === 0 || servers.every((s) => s === '127.0.0.1' || s === '::1');
    if (onlyLoopback) {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        console.log(`\x1b[33m%s\x1b[0m`, `⚠ No usable system DNS for Node (${servers.join(', ') || 'none'}), using 8.8.8.8 / 1.1.1.1`);
    }
};

const connectDB = async () => {
    try {
        ensureUsableDns();
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`\x1b[32m%s\x1b[0m`, `✓ MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`\x1b[31m%s\x1b[0m`, `✗ Error Connecting to MongoDB: ${error.message}`);
        // Exit process with failure if initial connection fails
        process.exit(1);
    }
};

module.exports = connectDB;
