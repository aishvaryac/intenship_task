const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 80
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },

        assignee: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 60
        },

        priority: {
            type: String,
            enum: ["low", "medium", "high", "urgent"],
            default: "medium"
        },

        status: {
            type: String,
            enum: ["todo", "in_progress", "review", "done"],
            default: "todo"
        },

        dueDate: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        },

        tags: {
            type: [{
                type: String,
                trim: true,
                lowercase: true,
                maxlength: 20
            }],
            default: [],
            validate: {
                validator: value => value.length <= 5,
                message: "Maximum 5 tags allowed"
            }
        },

        attachmentUrl: {
            type: String,
            default: null,
            validate: {
                validator: function (value) {
                    return !value || (
                        value.startsWith("https://") &&
                        value.includes("res.cloudinary.com")
                    );
                },
                message: "Attachment must be a valid Cloudinary HTTPS URL"
            }
        },


        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true,
        strict: "throw"
    }
);

module.exports = mongoose.model("Task", taskSchema);