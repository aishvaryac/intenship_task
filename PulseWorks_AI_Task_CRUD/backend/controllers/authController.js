const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const cookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
});

const createToken = (user) => {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in .env');
    return jwt.sign(
        { id: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
    );
};

const safeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role
});

exports.register = async (req, res, next) => {
    try {
        const { name, email, password } = req.body || {};
        if (![name, email, password].every(v => typeof v === 'string' && v.trim())) {
            return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
        }
        if (password.length < 8) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
        }
        const normalizedEmail = email.trim().toLowerCase();
        if (await User.findOne({ email: normalizedEmail })) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: await bcrypt.hash(password, 12),
            role: 'member'
        });
        const token = createToken(user);
        res.cookie('pulseworks_token', token, cookieOptions());
        return res.status(201).json({ success: true, message: 'Registration successful.', user: safeUser(user) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: 'Email already registered.' });
        next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};
        if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }
        const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }
        res.cookie('pulseworks_token', createToken(user), cookieOptions());
        return res.json({ success: true, message: 'Login successful.', user: safeUser(user) });
    } catch (error) { next(error); }
};

exports.logout = (req, res) => {
    res.clearCookie('pulseworks_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
    });
    return res.json({ success: true, message: 'Logged out successfully.' });
};

exports.me = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(401).json({ success: false, message: 'Account no longer exists.' });
        res.json({ success: true, user: safeUser(user) });
    } catch (error) { next(error); }
};

exports.listUsers = async (req, res, next) => {
    try {
        const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 });
        res.json({ success: true, data: users });
    } catch (error) { next(error); }
};
