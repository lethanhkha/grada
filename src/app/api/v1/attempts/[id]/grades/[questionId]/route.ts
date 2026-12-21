import { z } from "zod";
import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { gradingService } from "@/server/services/gradingService";

const gradeSchema = z.object({
  score: z.number().min(0).max(100),
  feedback: z.string().max(2000).optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string; questionId: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id, questionId } = await context.params;
    const body = gradeSchema.parse(await request.json());
    const result = await gradingService.gradeQuestion(principal, id, questionId, body);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
