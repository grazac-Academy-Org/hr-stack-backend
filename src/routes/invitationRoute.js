const express = require("express");
const controller = require("../controllers/invitationController");
const authenticate = require("../middleware/authenticate"); // CHANGE to your team's actual middleware.
const authorize = require("../middleware/authorize");
const { PERMISSIONS } = require("../constants/permissions");

const router = express.Router();
router.use(authenticate);

router.post("/", authorize(PERMISSIONS.INVITATION_CREATE), controller.createInvitation);
router.get("/", authorize(PERMISSIONS.INVITATION_READ), controller.listInvitations);
router.get("/:id", authorize(PERMISSIONS.INVITATION_READ), controller.getInvitation);
router.post("/:token/accept", controller.acceptInvitation);
router.post("/:id/resend", authorize(PERMISSIONS.INVITATION_RESEND), controller.resendInvitation);
router.delete("/:id", authorize(PERMISSIONS.INVITATION_REVOKE), controller.revokeInvitation);

module.exports = router;
