const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Frontend (vercel.app) and backend (onrender.com) are different sites, so in production the
// session cookie must be SameSite=None; Secure. Locally it stays Lax and non-secure.
const isProd = process.env.NODE_ENV === "production";
const baseCookie = () => ({
    httpOnly: true,
    secure: isProd ? true : process.env.COOKIE_SECURE === "true",
    sameSite: isProd ? (process.env.COOKIE_SAME_SITE || "none") : (process.env.COOKIE_SAME_SITE || "lax"),
    path: "/"
});
const cookieOptions = () => ({ ...baseCookie(), maxAge: 7 * 24 * 60 * 60 * 1000 });

const createToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = (user) => ({
    id: user._id, name: user.name, email: user.email,
    role: user.role, department: user.department
});

exports.register = async (req, res, next) => {
    try {
        const { name, email, password } = req.body;
        const exists = await User.findOne({ email });
        if (exists) return res.status(409).json({ success: false, message: "Email is already registered" });

        // Public registration ALWAYS creates a member. Never accept role from the client.
        const user = await User.create({ name, email, password, role: "member" });
        res.cookie("token", createToken(user._id), cookieOptions());
        res.status(201).json({ success: true, message: "Registration successful", user: publicUser(user) });
    } catch (error) { next(error); }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email }).select("+password");
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ success: false, message: "Invalid email or password" });
        }
        res.cookie("token", createToken(user._id), cookieOptions());
        res.json({ success: true, message: "Login successful", user: publicUser(user) });
    } catch (error) { next(error); }
};

exports.me = (req, res) => res.json({ success: true, user: publicUser(req.user) });

exports.logout = (req, res) => {
    res.clearCookie("token", baseCookie());
    res.json({ success: true, message: "Logged out successfully" });
};
