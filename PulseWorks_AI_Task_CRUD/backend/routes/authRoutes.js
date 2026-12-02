const express = require('express');
const router = express.Router();
const { register, login, logout, me, listUsers } = require('../controllers/authController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, me);
router.get('/users', protect, allowRoles('admin'), listUsers);

module.exports = router;
