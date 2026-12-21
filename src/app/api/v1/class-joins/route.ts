import { requireUser } from "@/server/access/guards";
import { assertSameOrigin, getClientIp, jsonError, jsonOk } from "@/server/http/response";
import { joinClassSchema } from "@/server/schemas/classSchema";
import { classService } from "@/server/services/classService";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireUser();
    const body = joinClassSchema.parse(await request.json());
    const result = await classService.joinByCode(principal, body.code, getClientIp(request));
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
