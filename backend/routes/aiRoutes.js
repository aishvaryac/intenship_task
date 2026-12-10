
const express = require("express");
const router = express.Router();

const { rateLimit } = require("express-rate-limit");
const { protect } = require("../middleware/authMiddleware");

const {
    summarizeTask
} = require("../controllers/aiController");

// Allow a maximum of 10 requests per 15 minutes
const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many AI requests. Please try again after 15 minutes."
    }
});

// Authentication first, then rate limiting
router.post(
    "/summarize",
    protect,
    aiLimiter,
    summarizeTask
);

module.exports = router;
