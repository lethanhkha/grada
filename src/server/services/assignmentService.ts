import crypto from "node:crypto";
import { ResultVisibility, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";

function generateShareCode(): string {
  return `EXM-${crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6)}`;
}

export const assignmentService = {
  async createAssignment(
    principal: Principal,
    input: {
      classId?: string | null;
      revisionId: string;
      title: string;
      openAt: string;
      closeAt: string;
      durationMinutes: number;
      maxAttempts: number;
      allowLate: boolean;
      allowGuest?: boolean;
      resultVisibility: ResultVisibility;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được giao bài.", 403);
    }

    const revision = await prisma.examRevision.findFirst({
      where: { id: input.revisionId, exam: { ownerId: principal.id } },
      select: { id: true },
    });
    if (!revision) {
      throw new AppError("NOT_FOUND", "Không tìm thấy phiên bản đề thi đã xuất bản.", 404);
    }

    if (input.classId) {
      const cls = await prisma.class.findFirst({
        where: { id: input.classId, ownerId: principal.id },
        select: { id: true },
      });
      if (!cls) {
        throw new AppError("NOT_FOUND", "Không tìm thấy lớp học thuộc quyền quản lý của bạn.", 404);
      }
    }

    return prisma.assignment.create({
      data: {
        classId: input.classId || null,
        revisionId: input.revisionId,
        title: input.title,
        shareCode: generateShareCode(),
        allowGuest: Boolean(input.allowGuest),
        openAt: new Date(input.openAt),
        closeAt: new Date(input.closeAt),
        durationMinutes: input.durationMinutes,
        maxAttempts: input.maxAttempts,
        allowLate: input.allowLate,
        resultVisibility: input.resultVisibility,
      },
    });
  },
};
