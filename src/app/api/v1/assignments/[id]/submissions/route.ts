import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";
import { gradingService } from "@/server/services/gradingService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const assignment = await gradingService.listSubmissions(principal, id);
    return jsonOk({ assignment });
  } catch (err) {
    return jsonError(err);
  }
}
