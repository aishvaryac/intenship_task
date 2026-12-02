const express = require('express');
const router = express.Router();
const {
    createTask, getTasks, getTaskById, updateTask, deleteTask
} = require('../controllers/taskControllers');
const { protect } = require('../middleware/authMiddleware');
const { uploadAttachment } = require('../middleware/uploadMiddleware');

router.use(protect);
router.post('/create', uploadAttachment, createTask);
router.get('/getTask', getTasks);
router.get('/getTask/:id', getTaskById);
router.put('/update/:id', uploadAttachment, updateTask);
router.delete('/delete/:id', deleteTask);

module.exports = router;
