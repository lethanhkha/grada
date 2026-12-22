import crypto from "node:crypto";
import { AttemptStatus, MemberStatus, QuestionType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { gradeObjectiveQuestion } from "@/server/lib/grading";
import { deterministicShuffle } from "@/server/lib/shuffle";

export const ATTEMPT_DEADLINE_GRACE_MS = 5000;

export type StudentExamDTO = {
  attemptId: string;
  assignmentId: string;
  isPreview: boolean;
  assignmentTitle: string;
  startedAt: string;
  deadlineAt: string;
  serverNow: string;
  status: AttemptStatus;
  questions: Array<{
    id: string;
    type: QuestionType;
    contentHtml: string;
    points: number;
    choices: Array<{ id: string; content: string }>;
    savedAnswer: {
      selectedChoiceIds: string[];
      essayText: string | null;
      flagged: boolean;
    };
  }>;
};

export function computeDeadlineAt(startedAt: Date, durationMinutes: number, closeAt: Date): Date {
  const byDuration = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
  return byDuration.getTime() <= closeAt.getTime() ? byDuration : closeAt;
}

export const attemptService = {
  async startOrResumeAttempt(
    principal: Principal,
    assignmentId: string,
    options?: { preview?: boolean }
  ) {
    return prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.findUnique({
        where: { id: assignmentId },
        select: {
          id: true,
          classId: true,
          allowGuest: true,
          openAt: true,
          closeAt: true,
          durationMinutes: true,
          maxAttempts: true,
          class: { select: { ownerId: true } },
          revision: { select: { exam: { select: { ownerId: true } } } },
        },
      });
      if (!assignment) {
        throw new AppError("NOT_FOUND", "Không tìm thấy bài thi.", 404);
      }

      const isOwner =
        assignment.class?.ownerId === principal.id ||
        assignment.revision.exam.ownerId === principal.id;

      if (options?.preview && !isOwner && principal.role !== Role.ADMIN) {
        throw new AppError("FORBIDDEN", "Chỉ giảng viên phụ trách mới được thi thử đề này.", 403);
      }

      const isPreview = Boolean(options?.preview || isOwner);

      if (!isPreview && assignment.classId && !assignment.allowGuest) {
        const member = await tx.classMember.findUnique({
          where: {
            classId_userId: { classId: assignment.classId, userId: principal.id },
          },
          select: { status: true },
        });
        if (!member || member.status !== MemberStatus.APPROVED) {
          throw new AppError("NOT_FOUND", "Không tìm thấy bài thi trong lớp của bạn.", 404);
        }
      }

      const existing = await tx.attempt.findMany({
        where: { assignmentId, studentId: principal.id },
        orderBy: { attemptNumber: "desc" },
      });

      const inProgress = existing.find(
        (a) => a.status === AttemptStatus.IN_PROGRESS && a.isPreview === isPreview
      );
      if (inProgress) {
        return inProgress;
      }

      const now = new Date();
      if (!isPreview && (now < assignment.openAt || now > assignment.closeAt)) {
        throw new AppError("ASSIGNMENT_NOT_OPEN", "Bài thi hiện chưa mở hoặc đã đóng.", 403);
      }

      const realAttemptsCount = existing.filter((a) => !a.isPreview).length;
      if (!isPreview && assignment.maxAttempts > 0 && realAttemptsCount >= assignment.maxAttempts) {
        throw new AppError("ATTEMPT_LIMIT_REACHED", "Bạn đã sử dụng hết số lượt làm bài.", 409);
      }

      const nextNum = (existing[0]?.attemptNumber ?? 0) + 1;
      const deadlineAt = isPreview
        ? new Date(now.getTime() + assignment.durationMinutes * 60 * 1000)
        : computeDeadlineAt(now, assignment.durationMinutes, assignment.closeAt);

      return tx.attempt.create({
        data: {
          assignmentId,
          studentId: principal.id,
          attemptNumber: nextNum,
          startedAt: now,
          deadlineAt,
          status: AttemptStatus.IN_PROGRESS,
          isPreview,
          shuffleSeed: crypto.randomBytes(16).toString("hex"),
        },
      });
    });
  },

  async getStudentExamDto(principal: Principal, attemptId: string): Promise<StudentExamDTO> {
    const attempt = await prisma.attempt.findFirst({
      where: { id: attemptId, studentId: principal.id },
      include: {
        answers: true,
        assignment: {
          include: {
            revision: {
              include: {
                questions: {
                  orderBy: { orderIndex: "asc" },
                  include: {
                    choices: {
                      orderBy: { orderIndex: "asc" },
                      select: { id: true, content: true }, // TUYỆT ĐỐI KHÔNG SELECT isCorrect
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
    }

    const answerMap = new Map(attempt.answers.map((a) => [a.revisionQuestionId, a]));
    const rev = attempt.assignment.revision;

    const orderedQuestions = rev.shuffleQuestions
      ? deterministicShuffle(rev.questions, `${attempt.shuffleSeed}:questions`)
      : rev.questions;

    return {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      isPreview: attempt.isPreview,
      assignmentTitle: attempt.assignment.title,
      startedAt: attempt.startedAt.toISOString(),
      deadlineAt: attempt.deadlineAt.toISOString(),
      serverNow: new Date().toISOString(),
      status: attempt.status,
      questions: orderedQuestions.map((q) => {
        const orderedChoices = rev.shuffleChoices
          ? deterministicShuffle(q.choices, `${attempt.shuffleSeed}:q:${q.id}`)
          : q.choices;
        const saved = answerMap.get(q.id);
        return {
          id: q.id,
          type: q.type,
          contentHtml: q.contentHtml,
          points: q.points,
          choices: orderedChoices.map((c) => ({ id: c.id, content: c.content })),
          savedAnswer: {
            selectedChoiceIds: saved?.selectedChoiceIds ?? [],
            essayText: saved?.essayText ?? null,
            flagged: saved?.flagged ?? false,
          },
        };
      }),
    };
  },

  async saveAnswer(
    principal: Principal,
    attemptId: string,
    revisionQuestionId: string,
    input: {
      selectedChoiceIds?: string[];
      essayText?: string | null;
      flagged?: boolean;
    }
  ) {
    const attempt = await prisma.attempt.findFirst({
      where: { id: attemptId, studentId: principal.id },
      select: {
        id: true,
        status: true,
        deadlineAt: true,
        assignment: { select: { revisionId: true } },
      },
    });

    if (!attempt) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
    }
    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError("ATTEMPT_ALREADY_SUBMITTED", "Bài làm đã được nộp.", 409);
    }

    const now = new Date();
    if (now.getTime() > attempt.deadlineAt.getTime() + ATTEMPT_DEADLINE_GRACE_MS) {
      throw new AppError(
        "ATTEMPT_DEADLINE_PASSED",
        "Không thể lưu câu trả lời sau hạn chót.",
        409
      );
    }

    const rq = await prisma.revisionQuestion.findFirst({
      where: { id: revisionQuestionId, revisionId: attempt.assignment.revisionId },
      select: { id: true, choices: { select: { id: true } } },
    });
    if (!rq) {
      throw new AppError("NOT_FOUND", "Câu hỏi không thuộc đề thi này.", 404);
    }

    const validChoiceSet = new Set(rq.choices.map((c) => c.id));
    const filteredChoices = (input.selectedChoiceIds ?? []).filter((id) => validChoiceSet.has(id));

    return prisma.answer.upsert({
      where: {
        attemptId_revisionQuestionId: { attemptId, revisionQuestionId },
      },
      update: {
        selectedChoiceIds: filteredChoices,
        essayText: input.essayText ?? undefined,
        flagged: input.flagged ?? undefined,
        savedAt: now,
      },
      create: {
        attemptId,
        revisionQuestionId,
        selectedChoiceIds: filteredChoices,
        essayText: input.essayText ?? null,
        flagged: input.flagged ?? false,
        savedAt: now,
      },
    });
  },

  async submitAttempt(principal: Principal, attemptId: string) {
    return prisma.$transaction(async (tx) => {
      const attempt = await tx.attempt.findFirst({
        where: { id: attemptId, studentId: principal.id },
        include: {
          answers: true,
          assignment: {
            include: {
              revision: {
                include: {
                  questions: {
                    include: {
                      choices: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!attempt) {
        throw new AppError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
      }

      // Idempotent: nộp lại trả về cùng kết quả
      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        return {
          attemptId: attempt.id,
          status: attempt.status,
          autoScore: attempt.autoScore ?? 0,
          totalScore: attempt.totalScore ?? 0,
          submittedAt: attempt.submittedAt?.toISOString() ?? null,
        };
      }

      const answerMap = new Map(attempt.answers.map((a) => [a.revisionQuestionId, a]));
      const questions = attempt.assignment.revision.questions;

      let autoScore = 0;
      let hasEssay = false;

      for (const q of questions) {
        if (q.type === QuestionType.ESSAY) {
          hasEssay = true;
          continue;
        }
        const ans = answerMap.get(q.id);
        const correctIds = q.choices.filter((c) => c.isCorrect).map((c) => c.id);
        autoScore += gradeObjectiveQuestion({
          type: q.type,
          points: q.points,
          correctChoiceIds: correctIds,
          selectedChoiceIds: ans?.selectedChoiceIds ?? [],
        });
      }

      const now = new Date();
      const nextStatus = hasEssay ? AttemptStatus.SUBMITTED : AttemptStatus.GRADED;

      const updated = await tx.attempt.update({
        where: { id: attempt.id },
        data: {
          status: nextStatus,
          submittedAt: now,
          autoScore,
          manualScore: hasEssay ? null : 0,
          totalScore: autoScore,
        },
      });

      return {
        attemptId: updated.id,
        status: updated.status,
        autoScore: updated.autoScore ?? 0,
        totalScore: updated.totalScore ?? 0,
        submittedAt: updated.submittedAt?.toISOString() ?? null,
      };
    });
  },
};
