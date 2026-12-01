const multer = require('multer');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp'
];

// Keep the file in memory; it is streamed straight to Cloudinary.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            const err = new Error('Only image files (JPG, PNG, GIF, WEBP) are allowed');
            err.statusCode = 400;
            return cb(err);
        }
        cb(null, true);
    }
});

// Wrapper that turns multer errors into clean 400 responses.
const uploadAttachment = (req, res, next) => {
    upload.single('attachment')(req, res, (err) => {
        if (!err) return next();

        if (err instanceof multer.MulterError) {
            const message =
                err.code === 'LIMIT_FILE_SIZE'
                    ? 'Image is too large. Maximum size is 5 MB'
                    : err.code === 'LIMIT_UNEXPECTED_FILE'
                        ? 'Unexpected file field. Use the field name "attachment"'
                        : err.message;
            return res.status(400).json({ success: false, message });
        }

        return res.status(err.statusCode || 400).json({
            success: false,
            message: err.message
        });
    });
};

module.exports = { uploadAttachment, MAX_FILE_SIZE, ALLOWED_MIME_TYPES };
