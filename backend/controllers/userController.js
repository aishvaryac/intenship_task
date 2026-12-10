const User = require("../models/User");

exports.getUsers = async (req, res, next) => {
    try {
        const users = await User.find().select("-password").sort({ createdAt: -1 }).limit(200);
        res.json({ success: true, count: users.length, data: users });
    } catch (error) { next(error); }
};

exports.updateUserRole = async (req, res, next) => {
    try {
        if (!["admin", "member"].includes(req.body.role)) {
            return res.status(400).json({ success: false, message: "Role must be admin or member" });
        }
        if (String(req.user._id) === req.params.id && req.body.role !== "admin") {
            return res.status(400).json({ success: false, message: "You cannot remove your own admin role" });
        }
        const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true, runValidators: true }).select("-password");
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        res.json({ success: true, message: "User role updated", data: user });
    } catch (error) { next(error); }
};

exports.deleteUser = async (req, res, next) => {
    try {
        if (String(req.user._id) === req.params.id) {
            return res.status(400).json({ success: false, message: "You cannot delete your own account here" });
        }
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        res.json({ success: true, message: "User deleted successfully" });
    } catch (error) { next(error); }
};
