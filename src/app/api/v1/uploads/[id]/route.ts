import { NextResponse } from "next/server";
import { MemberStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { jsonError } from "@/server/http/response";
import { readStoredImage } from "@/server/storage/uploadStorage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUser();
    const { id } = await context.params;

    const asset = await prisma.uploadedAsset.findUnique({
      where: { id },
      select: {
        id: true,
        ownerId: true,
        storedName: true,
        mimeType: true,
      },
    });

    if (!asset) {
      throw new AppError("NOT_FOUND", "Không tìm thấy tệp.", 404);
    }

    if (asset.ownerId !== principal.id && principal.role !== Role.ADMIN) {
      const hasStudentMembership = await prisma.classMember.findFirst({
        where: {
          userId: principal.id,
          status: MemberStatus.APPROVED,
          class: { ownerId: asset.ownerId },
        },
        select: { id: true },
      });
      if (!hasStudentMembership) {
        const hasAttemptAccess = await prisma.attempt.findFirst({
          where: {
            studentId: principal.id,
            assignment: {
              revision: {
                exam: { ownerId: asset.ownerId },
              },
            },
          },
          select: { id: true },
        });
        if (!hasAttemptAccess) {
          throw new AppError("NOT_FOUND", "Không tìm thấy tệp.", 404);
        }
      }
    }

    const bytes = await readStoredImage(asset.storedName);
    if (!bytes) {
      throw new AppError("NOT_FOUND", "Tệp không tồn tại trên lưu trữ.", 404);
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
