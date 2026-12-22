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
    const rawBody = await request.json().catch(() => ({}));
    const preview = rawBody?.preview === true;
    const attempt = await attemptService.startOrResumeAttempt(principal, id, { preview });
    return jsonOk({ attempt }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
