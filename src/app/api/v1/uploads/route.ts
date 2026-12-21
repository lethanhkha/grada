import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, getClientIp, jsonError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/rate-limit";
import { saveValidatedImage } from "@/server/storage/uploadStorage";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireRole([Role.TEACHER, Role.ADMIN]);
    await checkRateLimit({
      key: `upload:${principal.id}:${getClientIp(request)}`,
      limit: 30,
      windowSeconds: 300,
    });

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Vui lòng chọn tệp ảnh.", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveValidatedImage(buffer);

    const asset = await prisma.uploadedAsset.create({
      data: {
        ownerId: principal.id,
        storedName: saved.storedName,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      },
    });

    return jsonOk(
      {
        asset: {
          id: asset.id,
          url: `/api/v1/uploads/${asset.id}`,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
        },
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
