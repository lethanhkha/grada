import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";

export const examService = {
  async listExams(principal: Principal) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới quản lý đề thi.", 403);
    }
    return prisma.exam.findMany({
      where: { ownerId: principal.id },
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { questions: true, revisions: true } },
        revisions: {
          orderBy: { revisionNumber: "desc" },
          take: 1,
          select: { id: true, revisionNumber: true, totalPoints: true, publishedAt: true },
        },
      },
    });
  },

  async getExamDetail(principal: Principal, examId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền truy cập đề thi.", 403);
    }
    const exam = await prisma.exam.findFirst({
      where: { id: examId, ownerId: principal.id },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
          include: {
            question: {
              include: { choices: { orderBy: { orderIndex: "asc" } } },
            },
          },
        },
        revisions: {
          orderBy: { revisionNumber: "desc" },
        },
      },
    });
    if (!exam) {
      throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
    }
    return exam;
  },

  async createExam(
    principal: Principal,
    input: {
      title: string;
      description?: string;
      shuffleQuestions: boolean;
      shuffleChoices: boolean;
      items: Array<{ questionId: string; points: number }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được tạo đề thi.", 403);
    }

    const questionIds = Array.from(new Set(input.items.map((i) => i.questionId)));
    const ownedCount = await prisma.question.count({
      where: { id: { in: questionIds }, ownerId: principal.id, isArchived: false },
    });
    if (ownedCount !== questionIds.length) {
      throw new AppError("FORBIDDEN", "Một số câu hỏi không thuộc ngân hàng của bạn.", 403);
    }

    return prisma.exam.create({
      data: {
        ownerId: principal.id,
        title: input.title,
        description: input.description,
        shuffleQuestions: input.shuffleQuestions,
        shuffleChoices: input.shuffleChoices,
        questions: {
          create: input.items.map((item, idx) => ({
            questionId: item.questionId,
            points: item.points,
            orderIndex: idx,
          })),
        },
      },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
      },
    });
  },

  async updateExam(
    principal: Principal,
    examId: string,
    input: {
      title: string;
      description?: string;
      shuffleQuestions: boolean;
      shuffleChoices: boolean;
      items: Array<{ questionId: string; points: number }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền sửa đề thi.", 403);
    }

    return prisma.$transaction(async (tx) => {
      const exam = await tx.exam.findFirst({
        where: { id: examId, ownerId: principal.id },
        select: { id: true, isLocked: true },
      });
      if (!exam) {
        throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
      }
      if (exam.isLocked) {
        throw new AppError(
          "CONFLICT",
          "Đề thi đã xuất bản/giao bài nên bị khóa sửa. Hãy tạo bản sao để chỉnh sửa.",
          409
        );
      }

      const questionIds = Array.from(new Set(input.items.map((i) => i.questionId)));
      const ownedCount = await tx.question.count({
        where: { id: { in: questionIds }, ownerId: principal.id, isArchived: false },
      });
      if (ownedCount !== questionIds.length) {
        throw new AppError("FORBIDDEN", "Câu hỏi không thuộc quyền sở hữu của bạn.", 403);
      }

      await tx.examQuestion.deleteMany({ where: { examId } });
      return tx.exam.update({
        where: { id: examId },
        data: {
          title: input.title,
          description: input.description,
          shuffleQuestions: input.shuffleQuestions,
          shuffleChoices: input.shuffleChoices,
          questions: {
            create: input.items.map((item, idx) => ({
              questionId: item.questionId,
              points: item.points,
              orderIndex: idx,
            })),
          },
        },
      });
    });
  },

  async publishRevision(principal: Principal, examId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền xuất bản đề.", 403);
    }

    return prisma.$transaction(async (tx) => {
      const exam = await tx.exam.findFirst({
        where: { id: examId, ownerId: principal.id },
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: {
              question: {
                include: { choices: { orderBy: { orderIndex: "asc" } } },
              },
            },
          },
          revisions: {
            orderBy: { revisionNumber: "desc" },
            take: 1,
            select: { revisionNumber: true },
          },
        },
      });

      if (!exam) {
        throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
      }
      if (exam.questions.length === 0) {
        throw new AppError("VALIDATION_ERROR", "Đề thi chưa có câu hỏi nào.", 400);
      }

      const nextRevNum = (exam.revisions[0]?.revisionNumber ?? 0) + 1;
      const totalPoints = exam.questions.reduce((acc, q) => acc + q.points, 0);

      const revision = await tx.examRevision.create({
        data: {
          examId: exam.id,
          revisionNumber: nextRevNum,
          title: exam.title,
          shuffleQuestions: exam.shuffleQuestions,
          shuffleChoices: exam.shuffleChoices,
          totalPoints,
          questions: {
            create: exam.questions.map((eq, idx) => ({
              sourceId: eq.questionId,
              type: eq.question.type,
              contentHtml: eq.question.contentHtml,
              explanation: eq.question.explanation,
              points: eq.points,
              orderIndex: idx,
              choices: {
                create: eq.question.choices.map((c, cIdx) => ({
                  content: c.content,
                  isCorrect: c.isCorrect,
                  orderIndex: cIdx,
                })),
              },
            })),
          },
        },
      });

      await tx.exam.update({
        where: { id: exam.id },
        data: { isLocked: true },
      });

      return revision;
    });
  },

  async duplicateExam(principal: Principal, examId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền nhân bản đề.", 403);
    }

    const source = await prisma.exam.findFirst({
      where: { id: examId, ownerId: principal.id },
      include: { questions: { orderBy: { orderIndex: "asc" } } },
    });
    if (!source) {
      throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
    }

    return prisma.exam.create({
      data: {
        ownerId: principal.id,
        title: `${source.title} (Bản sao)`,
        description: source.description,
        shuffleQuestions: source.shuffleQuestions,
        shuffleChoices: source.shuffleChoices,
        isLocked: false,
        questions: {
          create: source.questions.map((q) => ({
            questionId: q.questionId,
            points: q.points,
            orderIndex: q.orderIndex,
          })),
        },
      },
    });
  },
};
