import { PrismaClient, Role } from "@prisma/client";
import { auth } from "../src/server/auth/auth";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || "admin@grada.local";
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMeAdmin123!";
  const name = process.env.SEED_ADMIN_NAME || "Quản trị viên Grada";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== Role.ADMIN) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: Role.ADMIN, emailVerified: true },
      });
    }
    console.info(`[SEED] Admin đã tồn tại: ${email}`);
    return;
  }

  const created = await auth.api.signUpEmail({
    body: {
      email,
      password,
      name,
      role: "STUDENT",
    },
  });

  if (created?.user?.id) {
    await prisma.user.update({
      where: { id: created.user.id },
      data: { role: Role.ADMIN, emailVerified: true },
    });
    console.info(`[SEED] Đã tạo tài khoản ADMIN: ${email}`);
  }
}

main()
  .catch((err) => {
    console.error("[SEED_ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
