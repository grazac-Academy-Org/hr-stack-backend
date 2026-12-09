const crypto = require("node:crypto");
const prisma = require("../config/prisma");
const { sendInvitationEmail } = require("../utils/email");

const TOKEN_BYTES = 32;
const INVITATION_HOURS = 48;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

async function createInvitation({ email, roleId, invitedById, appUrl }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw httpError("A valid email address is required", 400);
  }
  if (!roleId) throw httpError("roleId is required", 400);

  const [role, existingUser] = await Promise.all([
    prisma.role.findUnique({ where: { id: roleId }, select: { id: true, name: true } }),
    prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
  ]);
  if (!role) throw httpError("Role not found", 404);
  if (existingUser) throw httpError("A user with this email already exists", 409);

  const pending = await prisma.invitation.findFirst({
    where: { email: normalizedEmail, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (pending) throw httpError("A pending invitation already exists for this email", 409);

  const baseUrl = String(appUrl || process.env.APP_URL || "").replace(/\/$/, "");
  if (!baseUrl) throw httpError("APP_URL is not configured", 500);

  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  const expiresAt = new Date(Date.now() + INVITATION_HOURS * 60 * 60 * 1000);
  const invitation = await prisma.invitation.create({
    data: {
      email: normalizedEmail, tokenHash: hashToken(token), roleId, invitedById, expiresAt,
    },
    include: { role: { select: { id: true, name: true } } },
  });

  try {
    await sendInvitationEmail({
      to: normalizedEmail,
      invitationUrl: `${baseUrl}/accept-invitation?token=${token}`,
      roleName: role.name,
      expiresAt,
    });
  } catch (error) {
    await prisma.invitation.delete({ where: { id: invitation.id } });
    throw error;
  }

  return {
    id: invitation.id, email: invitation.email, role: invitation.role,
    status: invitation.status, expiresAt: invitation.expiresAt,
  };
}

async function listInvitations() {
  return prisma.invitation.findMany({
    select: {
      id: true, email: true, status: true, expiresAt: true, acceptedAt: true, createdAt: true,
      role: { select: { id: true, name: true } },
      invitedBy: { select: { id: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

async function getInvitation(id) {
  const invitation = await prisma.invitation.findUnique({
    where: { id },
    select: {
      id: true, email: true, status: true, expiresAt: true, acceptedAt: true, createdAt: true,
      role: { select: { id: true, name: true } },
    },
  });
  if (!invitation) throw httpError("Invitation not found", 404);
  return invitation;
}

async function acceptInvitation({ token, userId }) {
  if (!token) throw httpError("Invitation token is required", 400);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, isActive: true },
  });
  if (!user || user.isActive === false) throw httpError("User account is unavailable", 403);

  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { role: true },
  });
  if (!invitation) throw httpError("Invalid invitation token", 404);
  if (invitation.status !== "PENDING") throw httpError("Invitation is no longer pending", 409);
  if (invitation.expiresAt <= new Date()) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
    throw httpError("Invitation has expired", 410);
  }
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw httpError("This invitation belongs to a different email address", 403);
  }

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, status: "PENDING", expiresAt: { gt: new Date() } },
      data: { status: "ACCEPTED", acceptedAt: new Date() },
    });
    if (claimed.count !== 1) throw httpError("Invitation has already been processed", 409);

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: { roleId: invitation.roleId },
      select: { id: true, email: true, roleId: true },
    });
    return { invitationId: invitation.id, user: updatedUser, role: invitation.role };
  });
}

async function revokeInvitation(id) {
  const invitation = await prisma.invitation.findUnique({ where: { id } });
  if (!invitation) throw httpError("Invitation not found", 404);
  if (invitation.status !== "PENDING") throw httpError("Only pending invitations can be revoked", 409);
  return prisma.invitation.update({ where: { id }, data: { status: "REVOKED" } });
}

async function resendInvitation({ id, appUrl }) {
  const invitation = await prisma.invitation.findUnique({
    where: { id }, include: { role: { select: { name: true } } },
  });
  if (!invitation) throw httpError("Invitation not found", 404);
  if (invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
    throw httpError("Only unexpired pending invitations can be resent", 409);
  }

  const baseUrl = String(appUrl || process.env.APP_URL || "").replace(/\/$/, "");
  if (!baseUrl) throw httpError("APP_URL is not configured", 500);
  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  const expiresAt = new Date(Date.now() + INVITATION_HOURS * 60 * 60 * 1000);
  const updated = await prisma.invitation.update({
    where: { id }, data: { tokenHash: hashToken(token), expiresAt },
  });

  try {
    await sendInvitationEmail({
      to: updated.email,
      invitationUrl: `${baseUrl}/accept-invitation?token=${token}`,
      roleName: invitation.role.name,
      expiresAt,
    });
  } catch (error) {
    // Do not claim success. The newly generated link was not delivered; caller can retry.
    throw error;
  }
  return { id: updated.id, email: updated.email, status: updated.status, expiresAt };
}

module.exports = {
  createInvitation, listInvitations, getInvitation, acceptInvitation, revokeInvitation, resendInvitation,
};
