import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { assignmentService } from "@/server/services/assignmentService";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const force = new URL(request.url).searchParams.get("force") === "true";
    const result = await assignmentService.deleteAssignment(principal, id, { force });
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
