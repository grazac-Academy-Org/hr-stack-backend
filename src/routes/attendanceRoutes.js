const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { resolveTenantContext } = require("../middleware/tenantContext");
const {
  clockIn,
  clockOut,
  getHistory,
} = require("../controllers/attendanceController");

const router = express.Router();

router.use(authenticateUser, resolveTenantContext);

router.post("/clock-in", clockIn);
router.post("/clock-out", clockOut);
router.get("/history", getHistory);

module.exports = router;
