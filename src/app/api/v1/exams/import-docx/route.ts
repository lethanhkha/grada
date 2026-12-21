import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, getClientIp, jsonError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/rate-limit";
import { importDocxToDraft } from "@/server/services/docxImportService";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);

    await checkRateLimit({
      key: `exam-import-docx:${principal.id}:${getClientIp(request)}`,
      limit: 15,
      windowSeconds: 600,
      message: "Bạn đã tải lên quá nhiều tệp .docx trong ít phút qua. Vui lòng thử lại sau.",
    });

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Vui lòng chọn tệp .docx để nhập đề.", 400);
    }

    const result = await importDocxToDraft(principal, file);
    return jsonOk(result, 200);
  } catch (err) {
    return jsonError(err);
  }
}
