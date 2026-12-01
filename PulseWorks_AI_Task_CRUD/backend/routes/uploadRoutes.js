const express = require('express');
const router = express.Router();

const { uploadAttachment } = require('../middleware/uploadMiddleware');
const { uploadBuffer } = require('../utils/cloudinaryUpload');

// POST /upload  (multipart/form-data, field: "attachment")
// Standalone upload: returns the Cloudinary HTTPS URL.
router.post('/', uploadAttachment, async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image provided. Send it in the "attachment" field'
            });
        }
        const { url, publicId } = await uploadBuffer(req.file.buffer);
        return res.status(201).json({ success: true, data: { url, publicId } });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
