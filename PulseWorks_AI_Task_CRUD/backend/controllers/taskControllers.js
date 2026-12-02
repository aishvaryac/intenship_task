const Task = require('../models/Task');
const mongoose = require('mongoose');
const { uploadBuffer, deleteImage } = require('../utils/cloudinaryUpload');

const isAdmin = (req) => req.user.role === 'admin';
const ownedFilter = (req, id) => isAdmin(req) ? { _id: id } : { _id: id, user: req.user.id };

const createTask = async (req, res, next) => {
    let uploadedPublicId = '';
    try {
        const { title, description, status, priority } = req.body;
        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({ success: false, message: 'Title is required.' });
        }
        let attachment = '';
        if (req.file) {
            const uploaded = await uploadBuffer(req.file.buffer);
            attachment = uploaded.url;
            uploadedPublicId = uploaded.publicId;
        }
        const task = await Task.create({
            title: title.trim(), description, status, priority, attachment,
            attachmentPublicId: uploadedPublicId, user: req.user.id
        });
        return res.status(201).json({ success: true, message: 'Task created successfully.', data: task });
    } catch (error) {
        if (uploadedPublicId) await deleteImage(uploadedPublicId);
        next(error);
    }
};

const getTasks = async (req, res, next) => {
    try {
        const filter = isAdmin(req) ? {} : { user: req.user.id };
        const tasks = await Task.find(filter).sort({ createdAt: -1 }).populate('user', 'name email role');
        res.json({ success: true, count: tasks.length, data: tasks });
    } catch (error) { next(error); }
};

const getTaskById = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: 'Invalid task ID.' });
        const task = await Task.findOne(ownedFilter(req, id)).populate('user', 'name email role');
        if (!task) return res.status(404).json({ success: false, message: 'Task not found.' });
        res.json({ success: true, data: task });
    } catch (error) { next(error); }
};

const updateTask = async (req, res, next) => {
    let newPublicId = '';
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: 'Invalid task ID.' });

        const filter = ownedFilter(req, id);
        const previous = await Task.findOne(filter).select('+attachmentPublicId');
        if (!previous) return res.status(404).json({ success: false, message: 'Task not found.' });

        const updates = {};
        for (const field of ['title', 'description', 'status', 'priority']) {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        }
        if (updates.title !== undefined && (typeof updates.title !== 'string' || !updates.title.trim())) {
            return res.status(400).json({ success: false, message: 'Title cannot be empty.' });
        }
        if (req.file) {
            const uploaded = await uploadBuffer(req.file.buffer);
            updates.attachment = uploaded.url;
            updates.attachmentPublicId = uploaded.publicId;
            newPublicId = uploaded.publicId;
        } else if (req.body.removeAttachment === 'true' || req.body.removeAttachment === true) {
            updates.attachment = '';
            updates.attachmentPublicId = '';
        }
        if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: 'No update data provided.' });

        const task = await Task.findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true });
        if (!task) {
            if (newPublicId) await deleteImage(newPublicId);
            return res.status(404).json({ success: false, message: 'Task not found.' });
        }
        if (previous.attachmentPublicId && updates.attachment !== undefined) await deleteImage(previous.attachmentPublicId);
        res.json({ success: true, message: 'Task updated successfully.', data: task });
    } catch (error) {
        if (newPublicId) await deleteImage(newPublicId);
        next(error);
    }
};

const deleteTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: 'Invalid task ID.' });
        const task = await Task.findOneAndDelete(ownedFilter(req, id)).select('+attachmentPublicId');
        if (!task) return res.status(404).json({ success: false, message: 'Task not found.' });
        if (task.attachmentPublicId) await deleteImage(task.attachmentPublicId);
        res.json({ success: true, message: 'Task deleted successfully.' });
    } catch (error) { next(error); }
};

module.exports = { createTask, getTasks, getTaskById, updateTask, deleteTask };
