const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');

const FOLDER = 'pulseworks/task-attachments';

// Upload an in-memory buffer; resolves to { url (https), publicId }.
const uploadBuffer = (buffer) =>
    new Promise((resolve, reject) => {
        if (!isCloudinaryConfigured()) {
            const err = new Error('Cloudinary is not configured on the server');
            err.statusCode = 500;
            return reject(err);
        }

        const stream = cloudinary.uploader.upload_stream(
            { folder: FOLDER, resource_type: 'image' },
            (error, result) => {
                if (error) return reject(error);
                resolve({ url: result.secure_url, publicId: result.public_id });
            }
        );
        stream.end(buffer);
    });

// Best-effort delete; never throws so a Cloudinary hiccup can't block a task update/delete.
const deleteImage = async (publicId) => {
    if (!publicId || !isCloudinaryConfigured()) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (error) {
        console.error('Cloudinary delete failed:', error.message);
    }
};

module.exports = { uploadBuffer, deleteImage };
