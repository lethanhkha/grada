import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { createQuestionSchema, questionFilterSchema } from "@/server/schemas/questionSchema";
import { questionService } from "@/server/services/questionService";

export async function GET(request: Request) {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const url = new URL(request.url);
    const filter = questionFilterSchema.parse({
      q: url.searchParams.get("q") || undefined,
      type: url.searchParams.get("type") || undefined,
      difficulty: url.searchParams.get("difficulty") || undefined,
      topic: url.searchParams.get("topic") || undefined,
    });
    const questions = await questionService.listQuestions(principal, filter);
    return jsonOk({ questions });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const body = createQuestionSchema.parse(await request.json());
    const question = await questionService.createQuestion(principal, body);
    return jsonOk({ question }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
