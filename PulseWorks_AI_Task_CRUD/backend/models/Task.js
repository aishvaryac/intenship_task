const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Task title is required'],
            trim: true
        },
        description: {
            type: String,
            default: '',
            trim: true
        },
        status: {
            type: String,
            enum: ['pending', 'in progress', 'completed'],
            default: 'pending'
        },
        priority: {
            type: String,
            enum: ['low', 'medium', 'high'],
            default: 'medium'
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        // Cloudinary HTTPS URL of the attached image
        attachment: {
            type: String,
            default: '',
            validate: {
                validator: (v) => !v || /^https:\/\//.test(v),
                message: 'Attachment must be an HTTPS URL'
            }
        },
        // Needed to delete/replace the image on Cloudinary later
        attachmentPublicId: {
            type: String,
            default: '',
            select: false
        }
    },
    {
        timestamps: true
    }
);

const Task = mongoose.model('Task', taskSchema);

module.exports = Task;
