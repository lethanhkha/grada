import { requireUser } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";
import { gradingService } from "@/server/services/gradingService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUser();
    const { id } = await context.params;
    const result = await gradingService.getAttemptResult(principal, id);
    return jsonOk({ result });
  } catch (err) {
    return jsonError(err);
  }
}
