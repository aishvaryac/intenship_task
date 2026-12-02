const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { uploadAttachment } = require('../middleware/uploadMiddleware');
const { uploadBuffer } = require('../utils/cloudinaryUpload');

// Authenticated standalone image upload.
router.post('/', protect, uploadAttachment, async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'No image provided. Use field "attachment".' });
        const { url, publicId } = await uploadBuffer(req.file.buffer);
        return res.status(201).json({ success: true, data: { url, publicId } });
    } catch (error) { next(error); }
});
module.exports = router;
