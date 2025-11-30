import { PrismaClient, UserRole } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("Seeding database...")

  // Create default tenant
  const defaultTenant = await prisma.tenant.upsert({
    where: { domain: "default" },
    update: {},
    create: {
      name: "Default Tenant",
      domain: "default",
      settings: {},
      enabled: true,
    },
  })

  console.log("Created default tenant:", defaultTenant.name)

  // Create superadmin user (not associated with any tenant)
  const superadminPassword = await bcrypt.hash("admin123", 10)
  const superadmin = await prisma.user.upsert({
    where: { email: "admin@pbx.local" },
    update: {},
    create: {
      email: "admin@pbx.local",
      passwordHash: superadminPassword,
      name: "Super Admin",
      role: UserRole.superadmin,
      enabled: true,
      tenantId: null, // Superadmin has no tenant
    },
  })

  console.log("Created superadmin user:", superadmin.email)

  // Create a tenant admin for the default tenant
  const adminPassword = await bcrypt.hash("admin123", 10)
  const tenantAdmin = await prisma.user.upsert({
    where: { email: "admin@default.local" },
    update: {},
    create: {
      email: "admin@default.local",
      passwordHash: adminPassword,
      name: "Tenant Admin",
      role: UserRole.admin,
      enabled: true,
      tenantId: defaultTenant.id,
    },
  })

  console.log("Created tenant admin:", tenantAdmin.email)

  // Create some sample extensions
  const extensions = [
    { extensionNumber: "1001", callerIdName: "Reception", callerIdNumber: "1001" },
    { extensionNumber: "1002", callerIdName: "Sales", callerIdNumber: "1002" },
    { extensionNumber: "1003", callerIdName: "Support", callerIdNumber: "1003" },
  ]

  for (const ext of extensions) {
    const extension = await prisma.extension.upsert({
      where: {
        tenantId_extensionNumber: {
          tenantId: defaultTenant.id,
          extensionNumber: ext.extensionNumber,
        },
      },
      update: {},
      create: {
        extensionNumber: ext.extensionNumber,
        password: `ext${ext.extensionNumber}`,
        callerIdName: ext.callerIdName,
        callerIdNumber: ext.callerIdNumber,
        enabled: true,
        tenantId: defaultTenant.id,
      },
    })
    console.log("Created extension:", extension.extensionNumber)
  }

  console.log("Seeding complete!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
