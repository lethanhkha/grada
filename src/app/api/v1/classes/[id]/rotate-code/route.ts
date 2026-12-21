import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { classService } from "@/server/services/classService";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const updated = await classService.rotateJoinCode(principal, id);
    return jsonOk({ class: updated });
  } catch (err) {
    return jsonError(err);
  }
}
