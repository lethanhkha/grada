import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { createQuestionSchema } from "@/server/schemas/questionSchema";
import { questionService } from "@/server/services/questionService";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const body = createQuestionSchema.parse(await request.json());
    const question = await questionService.updateQuestion(principal, id, body);
    return jsonOk({ question });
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
    const result = await questionService.deleteQuestion(principal, id);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
