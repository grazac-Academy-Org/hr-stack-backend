const prisma = require("../config/prisma");
const { AppError } = require("./errorHandler");

async function resolveTenantContext(req, _res, next) {
  try {
    const userId = req.user?.id || req.user?.userId;
    const workspaceId = req.headers["x-workspace-id"] || req.params?.workspaceId || req.user?.workspaceId;

    if (!userId) {
      return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
    }
    if (!workspaceId) {
      return next(new AppError("Workspace context header (x-workspace-id) is required", 400, "MISSING_TENANT_CONTEXT"));
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId },
      },
    });

    if (!membership) {
      return next(new AppError("Access denied for workspace", 403, "FORBIDDEN_TENANT"));
    }

    req.tenant = {
      workspaceId,
      userId,
      role: membership.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { resolveTenantContext };
