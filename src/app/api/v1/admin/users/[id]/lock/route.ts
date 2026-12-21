import { z } from "zod";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/server/access/guards";
import { writeAuditLog } from "@/server/audit/auditLog";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, getClientIp, jsonError, jsonOk } from "@/server/http/response";

const lockSchema = z.object({
  isLocked: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.ADMIN]);
    const { id } = await context.params;
    const body = lockSchema.parse(await request.json());

    if (id === principal.id) {
      throw new AppError("CONFLICT", "Không thể tự khóa tài khoản quản trị đang dùng.", 409);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: { id: true } });
      if (!target) {
        throw new AppError("NOT_FOUND", "Không tìm thấy người dùng.", 404);
      }

      const user = await tx.user.update({
        where: { id },
        data: { isLocked: body.isLocked },
        select: { id: true, email: true, isLocked: true },
      });

      if (body.isLocked) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
      return user;
    });

    await writeAuditLog({
      actorId: principal.id,
      action: body.isLocked ? "LOCK_USER" : "UNLOCK_USER",
      target: `user:${id}`,
      ipAddress: getClientIp(request),
    });

    return jsonOk({ user: updated });
  } catch (err) {
    return jsonError(err);
  }
}
