const User = require("../models/User");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

exports.getContacts = async (req, res, next) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select("name email role department")
      .sort({ name: 1 })
      .limit(200);
    res.json({ success: true, data: users });
  } catch (error) { next(error); }
};

exports.getConversation = async (req, res, next) => {
  try {
    const otherId = req.params.userId;
    if (!/^[a-f\d]{24}$/i.test(otherId)) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }
    const other = await User.findById(otherId).select("_id");
    if (!other) return res.status(404).json({ success: false, message: "User not found" });
    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: other._id },
        { sender: other._id, receiver: req.user._id }
      ]
    }).populate("sender", "name email role")
      .populate("receiver", "name email role")
      .sort({ createdAt: 1 })
      .limit(300);
    res.json({ success: true, data: messages });
  } catch (error) { next(error); }
};

exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, data: notifications });
  } catch (error) { next(error); }
};

exports.markNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.json({ success: true, message: "Notifications marked as read" });
  } catch (error) { next(error); }
};
