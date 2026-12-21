import { z } from "zod";
import { requireUser } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { attemptService } from "@/server/services/attemptService";

const answerSchema = z.object({
  selectedChoiceIds: z.array(z.string()).max(20).optional(),
  essayText: z.string().max(20000).nullable().optional(),
  flagged: z.boolean().optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string; revisionQuestionId: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireUser();
    const { id, revisionQuestionId } = await context.params;
    const body = answerSchema.parse(await request.json());
    const saved = await attemptService.saveAnswer(principal, id, revisionQuestionId, body);
    return jsonOk({ savedAt: saved.savedAt.toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}
