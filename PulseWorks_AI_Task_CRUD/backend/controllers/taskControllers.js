
const Task = require('../models/Task');
const mongoose = require('mongoose');
const { uploadBuffer, deleteImage } = require('../utils/cloudinaryUpload');

// 1. CREATE TASK
const createTask = async (req, res, next) => {
    try {
        const { title, description, status, priority } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Title is required'
            });
        }

        let attachment = '';
        let attachmentPublicId = '';
        if (req.file) {
            const uploaded = await uploadBuffer(req.file.buffer);
            attachment = uploaded.url;
            attachmentPublicId = uploaded.publicId;
        }

        let task;
        try {
            task = await Task.create({
                title,
                description,
                status,
                priority,
                attachment,
                attachmentPublicId
            });
        } catch (dbError) {
            await deleteImage(attachmentPublicId); // don't orphan the image
            throw dbError;
        }

        return res.status(201).json({
            success: true,
            message: 'Task created successfully',
            data: task
        });

    } catch (error) {
        next(error);
    }
};

// 2. GET ALL TASKS
const getTasks = async (req, res, next) => {
    try {
        const tasks = await Task.find().sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tasks.length,
            data: tasks
        });

    } catch (error) {
        next(error);
    }
};

// 3. GET TASK BY ID
const getTaskById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task ID'
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        return res.status(200).json({
            success: true,
            data: task
        });

    } catch (error) {
        next(error);
    }
};

// 4. UPDATE TASK
const updateTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task ID'
            });
        }

        const { title, description, status, priority } = req.body;

        const updates = {};

        if (title !== undefined) updates.title = title;
        if (description !== undefined) updates.description = description;
        if (status !== undefined) updates.status = status;
        if (priority !== undefined) updates.priority = priority;

        // New image replaces the old one; removeAttachment=true clears it
        let newPublicId = null;
        if (req.file) {
            const uploaded = await uploadBuffer(req.file.buffer);
            updates.attachment = uploaded.url;
            updates.attachmentPublicId = uploaded.publicId;
            newPublicId = uploaded.publicId;
        } else if (req.body.removeAttachment === 'true' || req.body.removeAttachment === true) {
            updates.attachment = '';
            updates.attachmentPublicId = '';
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No update data provided'
            });
        }

        const touchesAttachment = 'attachment' in updates;
        const previous = touchesAttachment
            ? await Task.findById(id).select('+attachmentPublicId')
            : null;

        let task;
        try {
            task = await Task.findByIdAndUpdate(
                id,
                { $set: updates },
                {
                    new: true,
                    runValidators: true
                }
            );
        } catch (dbError) {
            await deleteImage(newPublicId);
            throw dbError;
        }

        if (!task) {
            await deleteImage(newPublicId);
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        if (previous?.attachmentPublicId) {
            await deleteImage(previous.attachmentPublicId);
        }

        return res.status(200).json({
            success: true,
            message: 'Task updated successfully',
            data: task
        });

    } catch (error) {
        next(error);
    }
};

// 5. DELETE TASK
const deleteTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task ID'
            });
        }

        const task = await Task.findByIdAndDelete(id).select('+attachmentPublicId');

        if (!task) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        await deleteImage(task.attachmentPublicId);

        return res.status(200).json({
            success: true,
            message: 'Task deleted successfully'
        });

    } catch (error) {
        next(error);
    }
};

// EXPORT FUNCTIONS
module.exports = {
    createTask,
    getTasks,
    getTaskById,
    updateTask,
    deleteTask
};
