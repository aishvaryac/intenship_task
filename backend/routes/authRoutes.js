const router = require("express").Router();
const { z } = require("zod");
const validate = require("../middleware/validate");
const { protect } = require("../middleware/authMiddleware");
const { register, login, me, logout } = require("../controllers/authController");

const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(8).max(72)
}).strict();

const loginSchema = z.object({
  email: z.string().trim().email().transform(v => v.toLowerCase()),
  password: z.string().min(1).max(72)
}).strict();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", protect, me);
router.post("/logout", logout);

module.exports = router;
