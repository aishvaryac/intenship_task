const Task = require("../models/Task");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");
const { recordTaskActivity } = require("../utils/activity");

const uploadToCloudinary = (file) => new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
        { folder: "pulseworks/task-attachments", resource_type: "image" },
        (error, result) => error ? reject(error) : resolve(result)
    );
    streamifier.createReadStream(file.buffer).pipe(stream);
});

const taskScope = (user) => user.role === "admin" ? {} : { createdBy: user._id };

exports.createTask = async (req, res, next) => {
    try {
        let attachmentUrl = null;
        if (req.file) {
            const uploadedImage = await uploadToCloudinary(req.file);
            attachmentUrl = uploadedImage.secure_url;
        }
        const task = await Task.create({ ...req.body, attachmentUrl, createdBy: req.user._id });
        await recordTaskActivity(req, "created", task);
        res.status(201).json({ success: true, message: "Task created successfully", data: task });
    } catch (error) { next(error); }
};

exports.getTasks = async (req, res, next) => {
    try {
        const tasks = await Task.find(taskScope(req.user)).sort({ createdAt: -1 }).limit(100);
        res.json({ success: true, count: tasks.length, data: tasks });
    } catch (error) { next(error); }
};

exports.getTaskById = async (req, res, next) => {
    try {
        const task = await Task.findOne({ _id: req.params.id, ...taskScope(req.user) });
        if (!task) return res.status(404).json({ success: false, message: "Task not found" });
        res.json({ success: true, data: task });
    } catch (error) { next(error); }
};

exports.updateTask = async (req, res, next) => {
    try {
        const task = await Task.findOneAndUpdate(
            { _id: req.params.id, ...taskScope(req.user) },
            { $set: req.body },
            { new: true, runValidators: true }
        );
        if (!task) return res.status(404).json({ success: false, message: "Task not found" });
        await recordTaskActivity(req, "updated", task);
        res.json({ success: true, message: "Task updated successfully", data: task });
    } catch (error) { next(error); }
};

exports.deleteTask = async (req, res, next) => {
    try {
        const task = await Task.findByIdAndDelete(req.params.id);
        if (!task) return res.status(404).json({ success: false, message: "Task not found" });
        await recordTaskActivity(req, "deleted", task);
        res.json({ success: true, message: "Task deleted successfully" });
    } catch (error) { next(error); }
};
