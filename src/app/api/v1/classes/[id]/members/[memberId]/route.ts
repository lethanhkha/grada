import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { updateMemberSchema } from "@/server/schemas/classSchema";
import { classService } from "@/server/services/classService";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id, memberId } = await context.params;
    const body = updateMemberSchema.parse(await request.json());
    const updated = await classService.updateMember(principal, id, memberId, body.status);
    return jsonOk({ member: updated });
  } catch (err) {
    return jsonError(err);
  }
}
