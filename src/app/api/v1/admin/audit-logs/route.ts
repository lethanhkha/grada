import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    await requireRole([Role.ADMIN]);
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actor: { select: { name: true, email: true } },
      },
    });
    return jsonOk({ logs });
  } catch (err) {
    return jsonError(err);
  }
}
