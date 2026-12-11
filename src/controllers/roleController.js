const roleService = require("../services/roleService");

const wrap = (fn) => async (req, res, next) => {
  try {
    const result = await fn(req);
    return res.status(result.status || 200).json({
      success: true,
      message: result.message || "Request successful",
      data: result.data,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ success: false, message: "A role with that name already exists" });
    }
    return next(error);
  }
};

exports.createRole = wrap(async (req) => ({
  status: 201, message: "Role created", data: await roleService.createRole(req.body),
}));
exports.listRoles = wrap(async () => ({ data: await roleService.listRoles() }));
exports.getRole = wrap(async (req) => ({ data: await roleService.getRole(req.params.id) }));
exports.updateRole = wrap(async (req) => ({
  message: "Role updated", data: await roleService.updateRole(req.params.id, req.body),
}));
exports.deleteRole = wrap(async (req) => {
  await roleService.deleteRole(req.params.id);
  return { message: "Role deleted", data: null };
});
exports.setRolePermissions = wrap(async (req) => ({
  message: "Role permissions updated",
  data: await roleService.setRolePermissions(req.params.id, req.body.permissions),
}));
exports.getRoleUsers = wrap(async (req) => ({ data: await roleService.getRoleUsers(req.params.id) }));
