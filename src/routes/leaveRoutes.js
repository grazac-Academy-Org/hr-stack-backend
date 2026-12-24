const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { resolveTenantContext, requireWorkspaceRole } = require("../middleware/tenantContext");
const {
  validateCreateLeaveRequest,
  validateListLeaveRequests,
  validateLeaveBalanceQuery,
  validateLeaveCalendarQuery,
  validateLeaveIdParam,
  validateRejectLeaveRequest,
} = require("../validators/leaveValidator");
const {
  createLeaveRequest,
  listLeaveRequests,
  getLeaveBalance,
  approveLeaveRequest,
  rejectLeaveRequest,
  getLeaveCalendar,
} = require("../controllers/leaveController");

const router = express.Router();

router.use(authenticateUser, resolveTenantContext);

router.post("/", validateCreateLeaveRequest, createLeaveRequest);
router.get("/", validateListLeaveRequests, listLeaveRequests);
router.get("/balance", validateLeaveBalanceQuery, getLeaveBalance);
router.get("/calendar", validateLeaveCalendarQuery, getLeaveCalendar);

router.patch(
  "/:id/approve",
  requireWorkspaceRole("ADMIN", "HR_MANAGER"),
  validateLeaveIdParam,
  approveLeaveRequest
);
router.patch(
  "/:id/reject",
  requireWorkspaceRole("ADMIN", "HR_MANAGER"),
  validateLeaveIdParam,
  validateRejectLeaveRequest,
  rejectLeaveRequest
);

module.exports = router;
