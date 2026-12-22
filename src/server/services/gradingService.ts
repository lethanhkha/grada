import { AttemptStatus, MemberStatus, QuestionType, ResultVisibility, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Principal } from "@/server/access/guards";
import { writeAuditLog } from "@/server/audit/auditLog";
import { AppError } from "@/server/http/errors";
import { buildCsv } from "@/server/lib/csv";
import { gradeObjectiveQuestion } from "@/server/lib/grading";
import { deterministicShuffle } from "@/server/lib/shuffle";

export type QuestionOutcome =
  | "correct"
  | "incorrect"
  | "unanswered"
  | "pending_manual"
  | "hidden";

export function classifyQuestionOutcome(input: {
  type: QuestionType;
  canViewCorrectAnswers: boolean;
  selectedChoiceIds: string[];
  essayText: string | null;
  earnedPoints: number | null;
  maxPoints: number;
  manualScore: number | null;
}): QuestionOutcome {
  if (input.type === QuestionType.ESSAY) {
    if (!input.essayText || input.essayText.trim().length === 0) {
      return "unanswered";
    }
    if (input.manualScore === null) {
      return "pending_manual";
    }
    return input.maxPoints > 0 && input.manualScore >= input.maxPoints ? "correct" : "incorrect";
  }

  if (input.selectedChoiceIds.length === 0) {
    return "unanswered";
  }
  if (!input.canViewCorrectAnswers) {
    return "hidden";
  }
  return input.maxPoints > 0 && (input.earnedPoints ?? 0) >= input.maxPoints
    ? "correct"
    : "incorrect";
}

export function canViewCorrectAnswers(
  visibility: ResultVisibility,
  closeAt: Date,
  now = new Date()
): boolean {
  if (visibility === ResultVisibility.IMMEDIATE) return true;
  if (visibility === ResultVisibility.AFTER_CLOSE) {
    return now.getTime() >= closeAt.getTime();
  }
  return false;
}

export const gradingService = {
  async listTeacherGradingOverview(principal: Principal) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới xem được danh sách chấm bài.", 403);
    }
    return prisma.assignment.findMany({
      where: { class: { ownerId: principal.id } },
      orderBy: { createdAt: "desc" },
      include: {
        class: { select: { id: true, name: true } },
        _count: { select: { attempts: true } },
      },
    });
  },

  async listSubmissions(principal: Principal, assignmentId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới xem được bài nộp.", 403);
    }

    const assignment = await prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        OR: [
          { class: { ownerId: principal.id } },
          { revision: { exam: { ownerId: principal.id } } },
        ],
      },
      include: {
        class: { select: { id: true, name: true } },
        revision: {
          include: {
            questions: { orderBy: { orderIndex: "asc" } },
          },
        },
        attempts: {
          orderBy: { submittedAt: "desc" },
          include: {
            student: { select: { id: true, name: true, email: true } },
            answers: true,
            grades: true,
          },
        },
      },
    });

    if (!assignment) {
      throw new AppError("NOT_FOUND", "Không tìm thấy bài giao.", 404);
    }
    return assignment;
  },

  async gradeQuestion(
    principal: Principal,
    attemptId: string,
    revisionQuestionId: string,
    input: { score: number; feedback?: string }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được chấm điểm.", 403);
    }

    return prisma.$transaction(async (tx) => {
      const attempt = await tx.attempt.findFirst({
        where: {
          id: attemptId,
          assignment: { class: { ownerId: principal.id } },
        },
        include: {
          assignment: {
            include: {
              revision: {
                include: { questions: true },
              },
            },
          },
        },
      });

      if (!attempt) {
        throw new AppError("NOT_FOUND", "Không tìm thấy bài làm.", 404);
      }

      const rq = attempt.assignment.revision.questions.find((q) => q.id === revisionQuestionId);
      if (!rq) {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu hỏi trong đề.", 404);
      }
      if (input.score < 0 || input.score > rq.points) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Điểm phải nằm trong khoảng 0 đến ${rq.points}.`,
          400
        );
      }

      const existing = await tx.grade.findUnique({
        where: { attemptId_revisionQuestionId: { attemptId, revisionQuestionId } },
      });

      const grade = await tx.grade.upsert({
        where: { attemptId_revisionQuestionId: { attemptId, revisionQuestionId } },
        update: {
          score: input.score,
          feedback: input.feedback ?? null,
          graderId: principal.id,
        },
        create: {
          attemptId,
          revisionQuestionId,
          score: input.score,
          feedback: input.feedback ?? null,
          graderId: principal.id,
        },
      });

      await tx.gradeHistory.create({
        data: {
          gradeId: grade.id,
          oldScore: existing?.score ?? null,
          newScore: input.score,
          oldNote: existing?.feedback ?? null,
          newNote: input.feedback ?? null,
          editorId: principal.id,
        },
      });

      const allGrades = await tx.grade.findMany({ where: { attemptId } });
      const manualScore = allGrades.reduce((acc, g) => acc + g.score, 0);
      const essayIds = attempt.assignment.revision.questions
        .filter((q) => q.type === QuestionType.ESSAY)
        .map((q) => q.id);
      const allEssaysGraded = essayIds.every((id) =>
        allGrades.some((g) => g.revisionQuestionId === id)
      );

      const totalScore = (attempt.autoScore ?? 0) + manualScore;
      await tx.attempt.update({
        where: { id: attemptId },
        data: {
          manualScore,
          totalScore,
          status: allEssaysGraded ? AttemptStatus.GRADED : attempt.status,
        },
      });

      await writeAuditLog({
        actorId: principal.id,
        action: "GRADE_ESSAY",
        target: `attempt:${attemptId}:question:${revisionQuestionId}`,
        metadata: { oldScore: existing?.score ?? null, newScore: input.score },
      });

      return { grade, manualScore, totalScore };
    });
  },

  async getAttemptResult(principal: Principal, attemptId: string) {
    const attempt = await prisma.attempt.findFirst({
      where: {
        id: attemptId,
        OR: [
          { studentId: principal.id },
          { assignment: { class: { ownerId: principal.id } } },
          { assignment: { revision: { exam: { ownerId: principal.id } } } },
        ],
      },
      include: {
        student: { select: { name: true, email: true, isGuest: true } },
        answers: true,
        grades: true,
        assignment: {
          include: {
            class: { select: { name: true, ownerId: true } },
            revision: {
              include: {
                exam: { select: { ownerId: true } },
                questions: {
                  orderBy: { orderIndex: "asc" },
                  include: { choices: { orderBy: { orderIndex: "asc" } } },
                },
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new AppError("NOT_FOUND", "Không tìm thấy kết quả bài làm.", 404);
    }

    const ownerId =
      attempt.assignment.class?.ownerId ?? attempt.assignment.revision.exam.ownerId;
    const isTeacher = ownerId === principal.id || principal.role === Role.ADMIN;
    const showKey =
      isTeacher ||
      canViewCorrectAnswers(attempt.assignment.resultVisibility, attempt.assignment.closeAt);

    const ansMap = new Map(attempt.answers.map((a) => [a.revisionQuestionId, a]));
    const gradeMap = new Map(attempt.grades.map((g) => [g.revisionQuestionId, g]));

    const rev = attempt.assignment.revision;
    const orderedQuestions = rev.shuffleQuestions
      ? deterministicShuffle(rev.questions, attempt.shuffleSeed)
      : rev.questions;

    const attemptCount = await prisma.attempt.count({
      where: { assignmentId: attempt.assignmentId, studentId: attempt.studentId },
    });
    const now = new Date();
    const inWindow = now >= attempt.assignment.openAt && now <= attempt.assignment.closeAt;
    const canRetry =
      inWindow &&
      (attempt.assignment.maxAttempts === 0 || attemptCount < attempt.assignment.maxAttempts);

    const durationSeconds = attempt.submittedAt
      ? Math.max(0, Math.floor((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000))
      : null;

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let pendingManualCount = 0;

    const questions = orderedQuestions.map((q) => {
      const ans = ansMap.get(q.id);
      const gr = gradeMap.get(q.id);
      const orderedChoices = rev.shuffleChoices
        ? deterministicShuffle(q.choices, `${attempt.shuffleSeed}:q:${q.id}`)
        : q.choices;

      const selectedChoiceIds = ans?.selectedChoiceIds ?? [];
      const essayText = ans?.essayText ?? null;
      const manualScore = gr?.score ?? null;

      let earnedPoints: number | null = null;
      if (q.type === QuestionType.ESSAY) {
        earnedPoints = manualScore;
      } else if (showKey) {
        const correctIds = q.choices.filter((c) => c.isCorrect).map((c) => c.id);
        earnedPoints = gradeObjectiveQuestion({
          type: q.type,
          points: q.points,
          correctChoiceIds: correctIds,
          selectedChoiceIds,
        });
      }

      const outcome = classifyQuestionOutcome({
        type: q.type,
        canViewCorrectAnswers: showKey,
        selectedChoiceIds,
        essayText,
        earnedPoints,
        maxPoints: q.points,
        manualScore,
      });

      if (outcome === "correct") correctCount += 1;
      else if (outcome === "incorrect") incorrectCount += 1;
      else if (outcome === "unanswered") unansweredCount += 1;
      else if (outcome === "pending_manual") pendingManualCount += 1;

      return {
        id: q.id,
        type: q.type,
        contentHtml: q.contentHtml,
        points: q.points,
        earnedPoints,
        outcome,
        selectedChoiceIds,
        essayText,
        manualScore,
        feedback: gr?.feedback ?? null,
        explanation: showKey ? q.explanation : null,
        choices: orderedChoices.map((c) => ({
          id: c.id,
          content: c.content,
          ...(showKey ? { isCorrect: c.isCorrect } : {}),
        })),
      };
    });

    return {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      assignmentTitle: attempt.assignment.title,
      className: attempt.assignment.class?.name ?? "Link thi trực tiếp",
      studentName: attempt.student.name,
      isGuest: attempt.student.isGuest,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
      durationSeconds,
      shareCode: attempt.assignment.shareCode,
      canRetry,
      autoScore: attempt.autoScore ?? 0,
      manualScore: attempt.manualScore,
      totalScore: attempt.totalScore ?? 0,
      maxPoints: attempt.assignment.revision.totalPoints,
      canViewCorrectAnswers: showKey,
      summary: {
        totalQuestions: questions.length,
        correctCount,
        incorrectCount,
        unansweredCount,
        pendingManualCount,
      },
      questions,
    };
  },

  async getStatistics(principal: Principal, assignmentId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền xem thống kê.", 403);
    }

    const assignment = await prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        OR: [
          { class: { ownerId: principal.id } },
          { revision: { exam: { ownerId: principal.id } } },
        ],
      },
      include: {
        class: {
          include: {
            members: {
              where: { status: MemberStatus.APPROVED },
              include: { user: { select: { id: true, name: true, email: true } } },
            },
          },
        },
        revision: {
          include: {
            questions: {
              orderBy: { orderIndex: "asc" },
              include: { choices: true },
            },
          },
        },
        attempts: {
          where: { status: { not: AttemptStatus.IN_PROGRESS } },
          include: { answers: true },
        },
      },
    });

    if (!assignment) {
      throw new AppError("NOT_FOUND", "Không tìm thấy bài giao.", 404);
    }

    const scores = assignment.attempts.map((a) => a.totalScore ?? 0);
    const average =
      scores.length > 0 ? scores.reduce((acc, s) => acc + s, 0) / scores.length : 0;
    const highest = scores.length > 0 ? Math.max(...scores) : 0;
    const lowest = scores.length > 0 ? Math.min(...scores) : 0;

    const maxPoints = assignment.revision.totalPoints || 10;
    const buckets = [
      { label: "0–20%", count: 0 },
      { label: "20–40%", count: 0 },
      { label: "40–60%", count: 0 },
      { label: "60–80%", count: 0 },
      { label: "80–100%", count: 0 },
    ];
    for (const s of scores) {
      const pct = Math.min(100, Math.max(0, (s / maxPoints) * 100));
      const idx = pct >= 80 ? 4 : Math.floor(pct / 20);
      buckets[idx]!.count += 1;
    }

    const submittedUserIds = new Set(assignment.attempts.map((a) => a.studentId));
    const members = assignment.class?.members ?? [];
    const missingStudents = members
      .filter((m) => !submittedUserIds.has(m.userId))
      .map((m) => m.user);

    return {
      assignmentTitle: assignment.title,
      submittedCount: assignment.attempts.length,
      totalStudents: members.length,
      average: Number(average.toFixed(2)),
      highest: Number(highest.toFixed(2)),
      lowest: Number(lowest.toFixed(2)),
      distribution: buckets,
      missingStudents,
    };
  },

  async exportCsv(principal: Principal, assignmentId: string) {
    const data = await this.listSubmissions(principal, assignmentId);
    const headers = [
      "Học sinh",
      "Email",
      "Lần làm",
      "Trạng thái",
      "Điểm trắc nghiệm",
      "Điểm tự luận",
      "Tổng điểm",
      "Thời gian nộp",
    ];
    const rows = data.attempts.map((a) => [
      a.student.name,
      a.student.email,
      a.attemptNumber,
      a.status,
      a.autoScore ?? 0,
      a.manualScore ?? 0,
      a.totalScore ?? 0,
      a.submittedAt?.toISOString() ?? "",
    ]);
    return buildCsv(headers, rows);
  },
};
