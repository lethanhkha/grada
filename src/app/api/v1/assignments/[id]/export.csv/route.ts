import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { jsonError } from "@/server/http/response";
import { gradingService } from "@/server/services/gradingService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    const { id } = await context.params;
    const csv = await gradingService.exportCsv(principal, id);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="grada-${id}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
