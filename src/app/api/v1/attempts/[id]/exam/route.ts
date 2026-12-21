import { requireUser } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";
import { attemptService } from "@/server/services/attemptService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUser();
    const { id } = await context.params;
    const exam = await attemptService.getStudentExamDto(principal, id);
    return jsonOk(exam);
  } catch (err) {
    return jsonError(err);
  }
}
