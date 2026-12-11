require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/config/prisma");

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@hrstack.local" },
    update: {},
    create: {
      email: "admin@hrstack.local",
      password: passwordHash,
      isEmailVerified: true,
    },
  });

  const staffUser = await prisma.user.upsert({
    where: { email: "employee@hrstack.local" },
    update: {},
    create: {
      email: "employee@hrstack.local",
      password: passwordHash,
      isEmailVerified: true,
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "hrstack-hq" },
    update: {},
    create: {
      name: "HRStack HQ",
      slug: "hrstack-hq",
      ownerId: adminUser.id,
    },
  });

  await prisma.role.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "ADMIN" } },
    update: {},
    create: { workspaceId: workspace.id, name: "ADMIN", isSystem: true, permissions: ["*"] },
  });

  await prisma.role.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "EMPLOYEE" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: "EMPLOYEE",
      isSystem: true,
      permissions: ["leave:request", "checkin:create", "survey:respond", "document:read"],
    },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: adminUser.id } },
    update: { role: "ADMIN" },
    create: { workspaceId: workspace.id, userId: adminUser.id, role: "ADMIN" },
  });

  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: staffUser.id } },
    update: { role: "EMPLOYEE" },
    create: { workspaceId: workspace.id, userId: staffUser.id, role: "EMPLOYEE" },
  });

  const employee = await prisma.employee.upsert({
    where: { workspaceId_employeeCode: { workspaceId: workspace.id, employeeCode: "EMP-001" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      userId: staffUser.id,
      employeeCode: "EMP-001",
      fullName: "Ada Lovelace",
      department: "Engineering",
      jobTitle: "Backend Engineer",
      workMode: "REMOTE",
    },
  });

  await prisma.onboardingChecklist.create({
    data: {
      workspaceId: workspace.id,
      employeeId: employee.id,
      title: "Engineering Onboarding",
      status: "IN_PROGRESS",
      items: [
        { id: "1", title: "Verify Docker Postgres, Redis, and MinIO", completed: true },
        { id: "2", title: "Review multi-tenant RLS policies", completed: false },
      ],
    },
  });

  await prisma.survey.create({
    data: {
      workspaceId: workspace.id,
      title: "Milestone 1 Setup Pulse",
      questions: ["Was local setup smooth?", "Any environment blockers?"],
      responses: [],
      status: "ACTIVE",
    },
  });

  console.log("Seed completed:", { workspaceId: workspace.id, adminEmail: adminUser.email });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });