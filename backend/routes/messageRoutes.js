const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const {
  getContacts, getConversation, getNotifications, markNotificationsRead
} = require("../controllers/messageController");

router.use(protect);
router.get("/users", getContacts);
router.get("/conversation/:userId", getConversation);
router.get("/notifications", getNotifications);
router.patch("/notifications/read", markNotificationsRead);
module.exports = router;
