const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Optional first-admin bootstrap. Never expose ADMIN_PASSWORD to the browser or Git.
async function seedAdmin() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;
    if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
    const existing = await User.findOne({ email });
    if (existing) {
        if (existing.role !== 'admin') {
            existing.role = 'admin';
            await existing.save();
            console.log('Configured account promoted to admin.');
        }
        return;
    }
    await User.create({
        name: 'PulseWorks Admin',
        email,
        password: await bcrypt.hash(password, 12),
        role: 'admin'
    });
    console.log('Initial admin account created.');
}
module.exports = seedAdmin;
