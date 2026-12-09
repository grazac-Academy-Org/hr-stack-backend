const prisma = require("../config/prisma");

const getActorId = (req) => req.user?.id || req.user?._id || req.user?.userId;

const authorize = (...requiredPermissions) => async (req, res, next) => {
  try {
    const userId = getActorId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        isActive: true,
        role: { select: { permissions: { select: { name: true } } } },
      },
    });

    if (!user || user.isActive === false) {
      return res.status(403).json({ success: false, message: "Account is unavailable" });
    }

    const granted = new Set((user.role?.permissions || []).map((item) => item.name));
    const allowed = requiredPermissions.every((permission) => granted.has(permission));

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }

    req.authz = { userId, permissions: [...granted] };
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authorize;
