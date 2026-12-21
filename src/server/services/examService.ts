import { Difficulty, QuestionType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { writeAuditLog } from "@/server/audit/auditLog";
import { AppError } from "@/server/http/errors";
import { sanitizeQuestionHtml, sanitizeChoiceContent } from "@/server/lib/sanitize";

export const examService = {
  async listExams(principal: Principal) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới quản lý đề thi.", 403);
    }
    const exams = await prisma.exam.findMany({
      where: { ownerId: principal.id },
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { questions: true, revisions: true } },
        revisions: {
          orderBy: { revisionNumber: "desc" },
          select: {
            id: true,
            revisionNumber: true,
            totalPoints: true,
            publishedAt: true,
            assignments: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                title: true,
                shareCode: true,
                allowGuest: true,
                maxAttempts: true,
                durationMinutes: true,
                classId: true,
                _count: { select: { attempts: true } },
              },
            },
          },
        },
      },
    });

    return exams.map((exam) => {
      const assignmentCount = exam.revisions.reduce(
        (acc, rev) => acc + rev.assignments.length,
        0
      );
      const attemptCount = exam.revisions.reduce(
        (acc, rev) =>
          acc + rev.assignments.reduce((sum, a) => sum + a._count.attempts, 0),
        0
      );
      const latestRev = exam.revisions[0];
      return {
        ...exam,
        assignmentCount,
        attemptCount,
        revisions: latestRev
          ? [
              {
                ...latestRev,
                assignments: latestRev.assignments.slice(0, 3),
              },
            ]
          : [],
      };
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

  async composeExam(
    principal: Principal,
    input: {
      title: string;
      description?: string;
      shuffleQuestions: boolean;
      shuffleChoices: boolean;
      publishNow: boolean;
      questions: Array<{
        questionId?: string;
        type: QuestionType;
        topic: string;
        difficulty: Difficulty;
        contentHtml: string;
        explanation?: string;
        points: number;
        choices: Array<{ content: string; isCorrect: boolean }>;
      }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được tạo đề thi.", 403);
    }

    return prisma.$transaction(async (tx) => {
      const existingIds = Array.from(
        new Set(input.questions.map((q) => q.questionId).filter((id): id is string => Boolean(id)))
      );
      if (existingIds.length > 0) {
        const ownedCount = await tx.question.count({
          where: { id: { in: existingIds }, ownerId: principal.id, isArchived: false },
        });
        if (ownedCount !== existingIds.length) {
          throw new AppError("FORBIDDEN", "Một số câu hỏi không thuộc ngân hàng của bạn.", 403);
        }
      }

      const newQuestionsCount = input.questions.filter((q) => !q.questionId).length;
      if (newQuestionsCount > 0) {
        const currentTotal = await tx.question.count({
          where: { ownerId: principal.id, isArchived: false },
        });
        if (currentTotal + newQuestionsCount > 2000) {
          throw new AppError(
            "CONFLICT",
            "Ngân hàng câu hỏi vượt quá giới hạn tối đa 2000 câu.",
            409
          );
        }
      }

      const resolvedItems: Array<{ questionId: string; points: number; orderIndex: number }> = [];

      for (let idx = 0; idx < input.questions.length; idx += 1) {
        const item = input.questions[idx];
        if (item.questionId) {
          resolvedItems.push({
            questionId: item.questionId,
            points: item.points,
            orderIndex: idx,
          });
          continue;
        }

        const createdQuestion = await tx.question.create({
          data: {
            ownerId: principal.id,
            type: item.type,
            topic: item.topic || input.title,
            difficulty: item.difficulty,
            contentHtml: sanitizeQuestionHtml(item.contentHtml),
            explanation: item.explanation ? sanitizeQuestionHtml(item.explanation) : undefined,
            tags: [],
            choices:
              item.type === "ESSAY"
                ? undefined
                : {
                    create: item.choices.map((c, cIdx) => ({
                      content: sanitizeChoiceContent(c.content),
                      isCorrect: c.isCorrect,
                      orderIndex: cIdx,
                    })),
                  },
          },
          select: { id: true },
        });

        resolvedItems.push({
          questionId: createdQuestion.id,
          points: item.points,
          orderIndex: idx,
        });
      }

      const createdExam = await tx.exam.create({
        data: {
          ownerId: principal.id,
          title: input.title,
          description: input.description,
          shuffleQuestions: input.shuffleQuestions,
          shuffleChoices: input.shuffleChoices,
          isLocked: input.publishNow,
          questions: {
            create: resolvedItems,
          },
        },
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: {
              question: {
                include: { choices: { orderBy: { orderIndex: "asc" } } },
              },
            },
          },
        },
      });

      if (!input.publishNow) {
        return { exam: createdExam, revision: null };
      }

      const totalPoints = createdExam.questions.reduce((acc, q) => acc + q.points, 0);
      const revision = await tx.examRevision.create({
        data: {
          examId: createdExam.id,
          revisionNumber: 1,
          title: createdExam.title,
          shuffleQuestions: createdExam.shuffleQuestions,
          shuffleChoices: createdExam.shuffleChoices,
          totalPoints,
          questions: {
            create: createdExam.questions.map((eq, idx) => ({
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

      return { exam: createdExam, revision };
    });
  },

  async deleteExam(principal: Principal, examId: string, options?: { force?: boolean }) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền xóa đề thi.", 403);
    }

    const exam = await prisma.exam.findFirst({
      where: { id: examId, ownerId: principal.id },
      select: {
        id: true,
        title: true,
        revisions: { select: { id: true } },
      },
    });
    if (!exam) {
      throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
    }

    const revisionIds = exam.revisions.map((r) => r.id);
    const assignmentCount =
      revisionIds.length > 0
        ? await prisma.assignment.count({ where: { revisionId: { in: revisionIds } } })
        : 0;
    const attemptCount =
      revisionIds.length > 0
        ? await prisma.attempt.count({
            where: { assignment: { revisionId: { in: revisionIds } } },
          })
        : 0;

    if (assignmentCount > 0 && !options?.force) {
      throw new AppError(
        "CONFLICT",
        `Đề thi đang có ${assignmentCount} bài giao/link thi và ${attemptCount} lượt làm bài. Hãy xác nhận xóa vĩnh viễn nếu bạn muốn xóa toàn bộ.`,
        409
      );
    }

    await prisma.$transaction(async (tx) => {
      if (revisionIds.length > 0 && assignmentCount > 0) {
        const guestAttempts = await tx.attempt.findMany({
          where: {
            assignment: { revisionId: { in: revisionIds } },
            student: { isGuest: true },
          },
          select: { studentId: true },
        });
        const guestStudentIds = Array.from(new Set(guestAttempts.map((a) => a.studentId)));

        await tx.assignment.deleteMany({
          where: { revisionId: { in: revisionIds } },
        });
        await tx.exam.delete({ where: { id: examId } });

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
        await tx.exam.delete({ where: { id: examId } });
      }

      await writeAuditLog({
        actorId: principal.id,
        action: assignmentCount > 0 ? "DELETE_EXAM_FORCE" : "DELETE_EXAM",
        target: `exam:${examId}`,
        metadata: {
          title: exam.title,
          assignmentCount,
          attemptCount,
        },
      });
    });

    return {
      deleted: true,
      deletedAssignments: assignmentCount,
      deletedAttempts: attemptCount,
    };
  },

  async composeUpdateExam(
    principal: Principal,
    examId: string,
    input: {
      title: string;
      description?: string;
      shuffleQuestions: boolean;
      shuffleChoices: boolean;
      publishNow: boolean;
      questions: Array<{
        questionId?: string;
        type: QuestionType;
        topic: string;
        difficulty: Difficulty;
        contentHtml: string;
        explanation?: string;
        points: number;
        choices: Array<{ content: string; isCorrect: boolean }>;
      }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền chỉnh sửa đề thi.", 403);
    }

    return prisma.$transaction(async (tx) => {
      const existing = await tx.exam.findFirst({
        where: { id: examId, ownerId: principal.id },
        select: { id: true, isLocked: true },
      });
      if (!existing) {
        throw new AppError("NOT_FOUND", "Không tìm thấy đề thi.", 404);
      }
      if (existing.isLocked) {
        throw new AppError(
          "CONFLICT",
          "Đề thi đã xuất bản nên bị khóa sửa. Hãy tạo bản sao để chỉnh sửa.",
          409
        );
      }

      const resolvedItems: Array<{ questionId: string; points: number; orderIndex: number }> = [];

      for (let idx = 0; idx < input.questions.length; idx += 1) {
        const item = input.questions[idx];
        if (item.questionId) {
          const owned = await tx.question.findFirst({
            where: { id: item.questionId, ownerId: principal.id, isArchived: false },
            select: { id: true },
          });
          if (!owned) {
            throw new AppError("FORBIDDEN", "Một số câu hỏi không thuộc ngân hàng của bạn.", 403);
          }
          resolvedItems.push({
            questionId: item.questionId,
            points: item.points,
            orderIndex: idx,
          });
          continue;
        }

        const createdQuestion = await tx.question.create({
          data: {
            ownerId: principal.id,
            type: item.type,
            topic: item.topic || input.title,
            difficulty: item.difficulty,
            contentHtml: sanitizeQuestionHtml(item.contentHtml),
            explanation: item.explanation ? sanitizeQuestionHtml(item.explanation) : undefined,
            tags: [],
            choices:
              item.type === "ESSAY"
                ? undefined
                : {
                    create: item.choices.map((c, cIdx) => ({
                      content: sanitizeChoiceContent(c.content),
                      isCorrect: c.isCorrect,
                      orderIndex: cIdx,
                    })),
                  },
          },
          select: { id: true },
        });
        resolvedItems.push({
          questionId: createdQuestion.id,
          points: item.points,
          orderIndex: idx,
        });
      }

      await tx.examQuestion.deleteMany({ where: { examId } });
      const updatedExam = await tx.exam.update({
        where: { id: examId },
        data: {
          title: input.title,
          description: input.description,
          shuffleQuestions: input.shuffleQuestions,
          shuffleChoices: input.shuffleChoices,
          isLocked: input.publishNow,
          questions: { create: resolvedItems },
        },
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: {
              question: { include: { choices: { orderBy: { orderIndex: "asc" } } } },
            },
          },
        },
      });

      if (!input.publishNow) {
        return { exam: updatedExam, revision: null };
      }

      const totalPoints = updatedExam.questions.reduce((acc, q) => acc + q.points, 0);
      const revision = await tx.examRevision.create({
        data: {
          examId: updatedExam.id,
          revisionNumber: 1,
          title: updatedExam.title,
          shuffleQuestions: updatedExam.shuffleQuestions,
          shuffleChoices: updatedExam.shuffleChoices,
          totalPoints,
          questions: {
            create: updatedExam.questions.map((eq, idx) => ({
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

      return { exam: updatedExam, revision };
    });
  },
};
