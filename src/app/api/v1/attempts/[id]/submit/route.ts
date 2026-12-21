import { requireUser } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { attemptService } from "@/server/services/attemptService";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const principal = await requireUser();
    const { id } = await context.params;
    const result = await attemptService.submitAttempt(principal, id);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
