
import React, { useEffect, useMemo, useRef, useState } from "react";

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

const TaskForm = ({
    formData,
    setFormData,
    onSubmit,
    editing,
    onCancel,
    saving = false,
    attachmentFile,
    setAttachmentFile,
    existingAttachment = "",
    removeAttachment = false,
    setRemoveAttachment
}) => {
    const fileInputRef = useRef(null);
    const [fileError, setFileError] = useState("");

    const previewUrl = useMemo(
        () => (attachmentFile ? URL.createObjectURL(attachmentFile) : ""),
        [attachmentFile]
    );
    useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

    // clear the native input when the parent resets the form
    useEffect(() => {
        if (!attachmentFile && fileInputRef.current) fileInputRef.current.value = "";
    }, [attachmentFile]);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        setFileError("");
        if (!file) {
            setAttachmentFile(null);
            return;
        }
        if (!ALLOWED_TYPES.includes(file.type)) {
            setFileError("Only JPG, PNG, GIF or WEBP images are allowed.");
            e.target.value = "";
            setAttachmentFile(null);
            return;
        }
        if (file.size > MAX_SIZE) {
            setFileError("Image is too large. Maximum size is 5 MB.");
            e.target.value = "";
            setAttachmentFile(null);
            return;
        }
        setAttachmentFile(file);
        setRemoveAttachment?.(false);
    };

    const shownImage = previewUrl || (!removeAttachment ? existingAttachment : "");

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    return (
        <form onSubmit={onSubmit} className="space-y-4">

            <div>
                <label className="block font-semibold mb-2">
                    Task Title
                </label>

                <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="Enter task title"
                    required
                    maxLength={120}
                    className="w-full border rounded-lg p-3"
                />
            </div>

            <div>
                <label className="block font-semibold mb-2">
                    Description
                </label>

                <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Enter description"
                    rows="3"
                    className="w-full border rounded-lg p-3"
                />
            </div>

            <div>
                <label className="block font-semibold mb-2">
                    Status
                </label>

                <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full border rounded-lg p-3"
                >
                    <option value="pending">Pending</option>
                    <option value="in progress">In Progress</option>
                    <option value="completed">Completed</option>
                </select>
            </div>

            <div>
                <label className="block font-semibold mb-2">
                    Priority
                </label>

                <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleChange}
                    className="w-full border rounded-lg p-3"
                >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                </select>
            </div>

            <div>
                <label className="block font-semibold mb-2">
                    Attachment (image, max 5 MB)
                </label>

                <input
                    ref={fileInputRef}
                    type="file"
                    name="attachment"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={handleFileChange}
                    className="w-full border rounded-lg p-3"
                />

                {fileError && (
                    <p role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>
                )}

                {shownImage && (
                    <div className="mt-3 flex items-start gap-3">
                        <img
                            src={shownImage}
                            alt="Attachment preview"
                            className="h-28 w-28 rounded-lg border object-cover"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                if (attachmentFile) {
                                    setAttachmentFile(null);
                                } else {
                                    setRemoveAttachment?.(true);
                                }
                            }}
                            className="rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
                        >
                            Remove image
                        </button>
                    </div>
                )}
            </div>

            <div className="flex gap-3">

                <button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-700 text-white px-6 py-3 rounded-lg hover:bg-blue-800"
                >
                    {saving ? "Saving..." : editing ? "Update Task" : "Create Task"}
                </button>

                {editing && (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="bg-gray-500 text-white px-6 py-3 rounded-lg"
                    >
                        Cancel
                    </button>
                )}

            </div>

        </form>
    );
};

export default TaskForm;
