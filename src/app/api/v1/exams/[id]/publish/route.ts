import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { examService } from "@/server/services/examService";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const revision = await examService.publishRevision(principal, id);
    return jsonOk({ revision }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
