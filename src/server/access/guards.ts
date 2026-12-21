import { headers } from "next/headers";
import { Role } from "@prisma/client";
import { auth } from "@/server/auth/auth";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/server/http/errors";

export type Principal = {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
};

export async function getOptionalPrincipal(): Promise<Principal | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      emailVerified: true,
      isLocked: true,
    },
  });

  if (!dbUser || dbUser.isLocked) {
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    emailVerified: dbUser.emailVerified,
  };
}

export async function requireUser(): Promise<Principal> {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    throw new AppError("UNAUTHENTICATED", "Vui lòng đăng nhập để tiếp tục.", 401);
  }
  return principal;
}

export async function requireRole(allowed: Role[]): Promise<Principal> {
  const principal = await requireUser();
  if (!allowed.includes(principal.role)) {
    throw new AppError("FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.", 403);
  }
  return principal;
}
