import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    await requireRole([Role.ADMIN]);
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isLocked: true,
        emailVerified: true,
        createdAt: true,
      },
    });
    return jsonOk({ users });
  } catch (err) {
    return jsonError(err);
  }
}
