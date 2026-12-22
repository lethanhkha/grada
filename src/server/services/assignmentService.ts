import crypto from "node:crypto";
import { ResultVisibility, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { writeAuditLog } from "@/server/audit/auditLog";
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

  async deleteAssignment(
    principal: Principal,
    assignmentId: string,
    options?: { force?: boolean }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được hủy giao bài.", 403);
    }

    const assignment = await prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        OR: [
          { class: { ownerId: principal.id } },
          { revision: { exam: { ownerId: principal.id } } },
        ],
      },
      select: { id: true, title: true, classId: true },
    });

    if (!assignment) {
      throw new AppError("NOT_FOUND", "Không tìm thấy bài giao.", 404);
    }

    const attemptCount = await prisma.attempt.count({
      where: { assignmentId },
    });

    if (attemptCount > 0 && !options?.force) {
      throw new AppError(
        "CONFLICT",
        `Bài giao này đã có ${attemptCount} lượt làm bài. Hãy xác nhận hủy giao vĩnh viễn nếu bạn muốn xóa luôn các lượt làm bài này.`,
        409
      );
    }

    await prisma.$transaction(async (tx) => {
      if (attemptCount > 0) {
        const guestAttempts = await tx.attempt.findMany({
          where: { assignmentId, student: { isGuest: true } },
          select: { studentId: true },
        });
        const guestStudentIds = Array.from(new Set(guestAttempts.map((a) => a.studentId)));

        await tx.assignment.delete({ where: { id: assignmentId } });

        if (guestStudentIds.length > 0) {
          await tx.user.deleteMany({
            where: {
              id: { in: guestStudentIds },
              isGuest: true,
              attempts: { none: {} },
            },
          });
        }
      } else {
        await tx.assignment.delete({ where: { id: assignmentId } });
      }

      await writeAuditLog({
        actorId: principal.id,
        action: attemptCount > 0 ? "DELETE_ASSIGNMENT_FORCE" : "DELETE_ASSIGNMENT",
        target: `assignment:${assignmentId}`,
        metadata: {
          title: assignment.title,
          classId: assignment.classId,
          attemptCount,
        },
      });
    });

    return {
      deleted: true,
      deletedAttempts: attemptCount,
    };
  },
};
