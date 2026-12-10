const express = require("express");
const router = express.Router();
const { protect, adminOnly } = require("../middleware/authMiddleware");
const {
    createTask, getTasks, getTaskById, updateTask, deleteTask
} = require("../controllers/taskController");
const parseTaskForm = (req, res, next) => {
    try {
        if (typeof req.body.tags === "string") req.body.tags = JSON.parse(req.body.tags);
        next();
    } catch {
        res.status(400).json({ success: false, message: "Invalid tags format" });
    }
};
const validate = require("../middleware/validate");
const upload = require("../middleware/upload");
const taskValidation = require("../controllers/taskValidation");

router.use(protect);
router.post("/", upload.single("attachment"), parseTaskForm, validate(taskValidation), createTask);
router.get("/", getTasks);
router.get("/:id", getTaskById);
router.put("/:id", validate(taskValidation), updateTask);
router.delete("/:id", adminOnly, deleteTask);

module.exports = router;
