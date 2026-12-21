import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { composeExamSchema, createExamSchema } from "@/server/schemas/examSchema";
import { examService } from "@/server/services/examService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const exam = await examService.getExamDetail(principal, id);
    return jsonOk({ exam });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const body = createExamSchema.parse(await request.json());
    const exam = await examService.updateExam(principal, id, body);
    return jsonOk({ exam });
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
    const body = composeExamSchema.parse(await request.json());
    const result = await examService.composeUpdateExam(principal, id, body);
    return jsonOk(result);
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
    const force = new URL(request.url).searchParams.get("force") === "true";
    const result = await examService.deleteExam(principal, id, { force });
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
