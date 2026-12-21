import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { createAssignmentSchema } from "@/server/schemas/examSchema";
import { assignmentService } from "@/server/services/assignmentService";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const body = createAssignmentSchema.parse(await request.json());
    const assignment = await assignmentService.createAssignment(principal, body);
    return jsonOk({ assignment }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
