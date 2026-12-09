const prisma = require("../config/prisma");

const roleInclude = {
  permissions: { select: { id: true, name: true, description: true } },
  _count: { select: { users: true, invitations: true } },
};

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function createRole({ name, description }) {
  const cleanName = String(name || "").trim().toUpperCase();
  if (!cleanName) throw httpError("Role name is required", 400);

  return prisma.role.create({
    data: { name: cleanName, description: description?.trim() || null },
    include: roleInclude,
  });
}

async function listRoles() {
  return prisma.role.findMany({ include: roleInclude, orderBy: { createdAt: "desc" } });
}

async function getRole(id) {
  const role = await prisma.role.findUnique({ where: { id }, include: roleInclude });
  if (!role) throw httpError("Role not found", 404);
  return role;
}

async function updateRole(id, { name, description }) {
  await getRole(id);
  const data = {};

  if (name !== undefined) {
    const cleanName = String(name).trim().toUpperCase();
    if (!cleanName) throw httpError("Role name cannot be empty", 400);
    data.name = cleanName;
  }
  if (description !== undefined) data.description = description?.trim() || null;

  return prisma.role.update({ where: { id }, data, include: roleInclude });
}

async function deleteRole(id) {
  const role = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true, invitations: true } } },
  });
  if (!role) throw httpError("Role not found", 404);
  if (role._count.users > 0 || role._count.invitations > 0) {
    throw httpError("Cannot delete a role assigned to users or invitations", 409);
  }
  return prisma.role.delete({ where: { id } });
}

async function setRolePermissions(id, permissionNames) {
  await getRole(id);
  if (!Array.isArray(permissionNames) ||
      permissionNames.some((item) => typeof item !== "string")) {
    throw httpError("permissions must be an array of permission names", 400);
  }

  const names = [...new Set(permissionNames.map((item) => item.trim()).filter(Boolean))];
  const permissions = await prisma.permission.findMany({
    where: { name: { in: names } },
    select: { id: true, name: true },
  });

  if (permissions.length !== names.length) {
    const found = new Set(permissions.map((item) => item.name));
    throw httpError(`Unknown permissions: ${names.filter((name) => !found.has(name)).join(", ")}`, 400);
  }

  return prisma.role.update({
    where: { id },
    data: { permissions: { set: permissions.map(({ id: permissionId }) => ({ id: permissionId })) } },
    include: roleInclude,
  });
}

async function getRoleUsers(id) {
  await getRole(id);
  return prisma.user.findMany({
    where: { roleId: id },
    select: { id: true, email: true, isActive: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
}

module.exports = {
  createRole, listRoles, getRole, updateRole, deleteRole, setRolePermissions, getRoleUsers,
};
