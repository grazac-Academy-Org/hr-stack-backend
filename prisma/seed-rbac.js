
const prisma = require("../src/config/prisma");
const { PERMISSIONS } = require("../src/constants/permissions");

async function main() {
    const descriptions = {
        [PERMISSIONS.ROLE_CREATE]: "Create roles",
        [PERMISSIONS.ROLE_READ]: "View roles",
        [PERMISSIONS.ROLE_UPDATE]: "Update roles",
        [PERMISSIONS.ROLE_DELETE]: "Delete roles",
        [PERMISSIONS.ROLE_ASSIGN_PERMISSIONS]: "Assign permissions to roles",
        [PERMISSIONS.USER_READ]: "View users",
        [PERMISSIONS.INVITATION_CREATE]: "Create invitations",
        [PERMISSIONS.INVITATION_READ]: "View invitations",
        [PERMISSIONS.INVITATION_RESEND]: "Resend invitations",
        [PERMISSIONS.INVITATION_REVOKE]: "Revoke invitations",
    };

    for (const [name, description] of Object.entries(descriptions)) {
        await prisma.permission.upsert({
            where: { name },
            update: { description },
            create: { name, description },
        });
    }

    const allPermissions = await prisma.permission.findMany();

    const superAdmin = await prisma.role.upsert({
        where: { name: "SUPER_ADMIN" },
        update: {},
        create: {
            name: "SUPER_ADMIN",
            description: "Full system access",
        },
    });

    await prisma.role.update({
        where: { id: superAdmin.id },
        data: {
            permissions: {
                set: allPermissions.map(({ id }) => ({ id })),
            },
        },
    });

    const adminNames = [
        PERMISSIONS.ROLE_READ,
        PERMISSIONS.USER_READ,
        PERMISSIONS.INVITATION_CREATE,
        PERMISSIONS.INVITATION_READ,
        PERMISSIONS.INVITATION_RESEND,
        PERMISSIONS.INVITATION_REVOKE,
    ];

    const adminPermissions = allPermissions.filter(({ name }) =>
        adminNames.includes(name)
    );

    const admin = await prisma.role.upsert({
        where: { name: "ADMIN" },
        update: {},
        create: {
            name: "ADMIN",
            description: "Administrative access",
        },
    });

    await prisma.role.update({
        where: { id: admin.id },
        data: {
            permissions: {
                set: adminPermissions.map(({ id }) => ({ id })),
            },
        },
    });

    console.log("RBAC permissions and roles seeded successfully.");
}

main()
    .catch((error) => {
        console.error("RBAC seeding failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
