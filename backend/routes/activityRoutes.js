const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const { getActivities } = require("../controllers/activityController");

router.use(protect);
router.get("/", getActivities);
module.exports = router;
