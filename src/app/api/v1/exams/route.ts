import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { createExamSchema } from "@/server/schemas/examSchema";
import { examService } from "@/server/services/examService";

export async function GET() {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const exams = await examService.listExams(principal);
    return jsonOk({ exams });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const body = createExamSchema.parse(await request.json());
    const exam = await examService.createExam(principal, body);
    return jsonOk({ exam }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
