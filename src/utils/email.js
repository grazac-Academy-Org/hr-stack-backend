const nodemailer = require("nodemailer");

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.MAIL_FROM) {
    throw new Error("SMTP_HOST and MAIL_FROM must be configured to send invitations");
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporter;
}

async function sendInvitationEmail({ to, invitationUrl, roleName, expiresAt }) {
  return getTransporter().sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: "You have been invited",
    text: `You have been invited as ${roleName}. Accept your invitation: ${invitationUrl}. This link expires at ${expiresAt.toISOString()}.`,
    html: `<p>You have been invited as <strong>${roleName}</strong>.</p>
      <p><a href="${invitationUrl}">Accept invitation</a></p>
      <p>This link expires at ${expiresAt.toISOString()}.</p>`,
  });
}

module.exports = { sendInvitationEmail };
