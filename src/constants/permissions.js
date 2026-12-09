const PERMISSIONS = Object.freeze({
  ROLE_CREATE: "role:create",
  ROLE_READ: "role:read",
  ROLE_UPDATE: "role:update",
  ROLE_DELETE: "role:delete",
  ROLE_ASSIGN_PERMISSIONS: "role:assign_permissions",
  USER_READ: "user:read",
  INVITATION_CREATE: "invitation:create",
  INVITATION_READ: "invitation:read",
  INVITATION_RESEND: "invitation:resend",
  INVITATION_REVOKE: "invitation:revoke",
});

module.exports = { PERMISSIONS };
