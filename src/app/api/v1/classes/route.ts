import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { createClassSchema } from "@/server/schemas/classSchema";
import { classService } from "@/server/services/classService";

export async function GET() {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const classes = await classService.listTeacherClasses(principal);
    return jsonOk({ classes });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const body = createClassSchema.parse(await request.json());
    const created = await classService.createClass(principal, body);
    return jsonOk({ class: created }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
