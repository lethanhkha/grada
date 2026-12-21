import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { updateClassSchema } from "@/server/schemas/classSchema";
import { classService } from "@/server/services/classService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const cls = await classService.getTeacherClassDetail(principal, id);
    return jsonOk({ class: cls });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const body = updateClassSchema.parse(await request.json());
    const updated = await classService.updateClass(principal, id, body);
    return jsonOk({ class: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const result = await classService.deleteClass(principal, id);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
