import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { composeExamSchema } from "@/server/schemas/examSchema";
import { examService } from "@/server/services/examService";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const body = composeExamSchema.parse(await request.json());
    const result = await examService.composeExam(principal, body);
    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
