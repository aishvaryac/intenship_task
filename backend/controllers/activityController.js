const Activity = require("../models/Activity");

exports.getActivities = async (req, res, next) => {
  try {
    const activities = await Activity.find()
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, data: activities });
  } catch (error) { next(error); }
};
