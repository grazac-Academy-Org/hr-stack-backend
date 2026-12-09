const express = require("express");
const controller = require("../controllers/roleController");
const authenticate = require("../middleware/authenticate"); // CHANGE to your team's actual middleware.
const authorize = require("../middleware/authorize");
const { PERMISSIONS } = require("../constants/permissions");

const router = express.Router();
router.use(authenticate);

router.post("/", authorize(PERMISSIONS.ROLE_CREATE), controller.createRole);
router.get("/", authorize(PERMISSIONS.ROLE_READ), controller.listRoles);
router.get("/:id", authorize(PERMISSIONS.ROLE_READ), controller.getRole);
router.patch("/:id", authorize(PERMISSIONS.ROLE_UPDATE), controller.updateRole);
router.delete("/:id", authorize(PERMISSIONS.ROLE_DELETE), controller.deleteRole);
router.put("/:id/permissions", authorize(PERMISSIONS.ROLE_ASSIGN_PERMISSIONS), controller.setRolePermissions);
router.get("/:id/users", authorize(PERMISSIONS.USER_READ), controller.getRoleUsers);

module.exports = router;
