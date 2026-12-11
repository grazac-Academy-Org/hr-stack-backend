const service = require("../services/invitationService");
const actorId = (req) => req.user?.id || req.user?._id || req.user?.userId;

const wrap = (fn) => async (req, res, next) => {
  try {
    const result = await fn(req);
    return res.status(result.status || 200).json({
      success: true, message: result.message || "Request successful", data: result.data,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ success: false, message: "A conflicting record already exists" });
    }
    return next(error);
  }
};

exports.createInvitation = wrap(async (req) => ({
  status: 201,
  message: "Invitation created and email sent",
  data: await service.createInvitation({ ...req.body, invitedById: actorId(req) }),
}));
exports.listInvitations = wrap(async () => ({ data: await service.listInvitations() }));
exports.getInvitation = wrap(async (req) => ({ data: await service.getInvitation(req.params.id) }));
exports.acceptInvitation = wrap(async (req) => ({
  message: "Invitation accepted",
  data: await service.acceptInvitation({
    token: req.body?.token || req.params.token,
    userId: actorId(req),
  }),
}));
exports.resendInvitation = wrap(async (req) => ({
  message: "Invitation resent", data: await service.resendInvitation({ id: req.params.id }),
}));
exports.revokeInvitation = wrap(async (req) => {
  await service.revokeInvitation(req.params.id);
  return { message: "Invitation revoked", data: null };
});
