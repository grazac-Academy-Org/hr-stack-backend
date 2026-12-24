
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({
  adapter,
});

async function withTenant(workspaceId, callback) {
  if (!workspaceId) {
    throw new Error("withTenant requires a valid workspaceId");
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`;
    return callback(tx);
  });
}

prisma.withTenant = withTenant;

module.exports = prisma;