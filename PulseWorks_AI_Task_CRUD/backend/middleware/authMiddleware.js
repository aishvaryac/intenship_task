const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    try {
        const cookieToken = req.cookies?.pulseworks_token;
        const authHeader = req.headers.authorization;
        const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
        const token = cookieToken || bearerToken;

        if (!token) return res.status(401).json({ success: false, message: 'Not authorized. Please log in.' });
        if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('_id role');
        if (!user) return res.status(401).json({ success: false, message: 'Account not found.' });

        req.user = { id: user._id.toString(), role: user.role };
        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' });
    }
};

const allowRoles = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, message: 'Forbidden: insufficient permissions.' });
    }
    next();
};

module.exports = { protect, allowRoles };
