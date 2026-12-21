import { ResultVisibility, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";

export const assignmentService = {
  async createAssignment(
    principal: Principal,
    input: {
      classId: string;
      revisionId: string;
      title: string;
      openAt: string;
      closeAt: string;
      durationMinutes: number;
      maxAttempts: number;
      allowLate: boolean;
      resultVisibility: ResultVisibility;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được giao bài.", 403);
    }

    const [cls, revision] = await Promise.all([
      prisma.class.findFirst({
        where: { id: input.classId, ownerId: principal.id },
        select: { id: true },
      }),
      prisma.examRevision.findFirst({
        where: { id: input.revisionId, exam: { ownerId: principal.id } },
        select: { id: true },
      }),
    ]);

    if (!cls) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lớp học thuộc quyền quản lý của bạn.", 404);
    }
    if (!revision) {
      throw new AppError("NOT_FOUND", "Không tìm thấy phiên bản đề thi đã xuất bản.", 404);
    }

    return prisma.assignment.create({
      data: {
        classId: input.classId,
        revisionId: input.revisionId,
        title: input.title,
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
