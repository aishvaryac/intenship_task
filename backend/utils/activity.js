const Activity = require("../models/Activity");
const Notification = require("../models/Notification");
const User = require("../models/User");

async function recordTaskActivity(req, action, task) {
  const activity = await Activity.create({
    actor: req.user._id,
    action,
    targetType: "task",
    targetId: String(task._id),
    targetTitle: task.title,
    details: action === "created" ? "created a task" : action === "updated" ? "updated a task" : "deleted a task"
  });
  const populated = await Activity.findById(activity._id).populate("actor", "name email role");
  const io = req.app.get("io");
  if (io) io.to("workspace:main").emit("activity:new", populated);

  // Persist activity notifications for the other workspace members.
  const members = await User.find({ _id: { $ne: req.user._id } }).select("_id").limit(200);
  if (members.length) {
    const docs = await Notification.insertMany(members.map(member => ({
      recipient: member._id,
      sender: req.user._id,
      type: "activity",
      title: `${req.user.name} ${action} a task`,
      body: task.title,
      link: "/activity"
    })));
    if (io) {
      for (const doc of docs) {
        io.to(`user:${doc.recipient}`).emit("notification:new", doc);
      }
    }
  }
  return populated;
}

module.exports = { recordTaskActivity };
