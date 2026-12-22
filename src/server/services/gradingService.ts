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

export type StudentSummaryDTO = {
  studentId: string;
  name: string;
  email: string;
  isGuest: boolean;
  attemptCount: number;
  bestScore: number;
  latestScore: number;
  averageScore: number;
  avgDurationSeconds: number | null;
  latestSubmittedAt: string | null;
  attempts: Array<{
    id: string;
    attemptNumber: number;
    totalScore: number;
    autoScore: number;
    manualScore: number | null;
    status: AttemptStatus;
    durationSeconds: number | null;
    submittedAt: string | null;
  }>;
};

export type QuestionAnalyticsDTO = {
  questionId: string;
  orderIndex: number;
  type: QuestionType;
  points: number;
  contentPreview: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  correctRate: number;
};

export function buildStudentSummaries(
  attempts: Array<{
    id: string;
    studentId: string;
    attemptNumber: number;
    status: AttemptStatus;
    startedAt: Date;
    submittedAt: Date | null;
    autoScore: number | null;
    manualScore: number | null;
    totalScore: number | null;
    student: { id: string; name: string; email: string; isGuest: boolean };
  }>
): StudentSummaryDTO[] {
  const byStudent = new Map<string, StudentSummaryDTO>();

  for (const a of attempts) {
    const durationSeconds = a.submittedAt
      ? Math.max(0, Math.floor((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000))
      : null;
    const score = a.totalScore ?? 0;

    let entry = byStudent.get(a.studentId);
    if (!entry) {
      entry = {
        studentId: a.studentId,
        name: a.student.name,
        email: a.student.email,
        isGuest: a.student.isGuest,
        attemptCount: 0,
        bestScore: score,
        latestScore: score,
        averageScore: 0,
        avgDurationSeconds: null,
        latestSubmittedAt: null,
        attempts: [],
      };
      byStudent.set(a.studentId, entry);
    }

    entry.attempts.push({
      id: a.id,
      attemptNumber: a.attemptNumber,
      totalScore: score,
      autoScore: a.autoScore ?? 0,
      manualScore: a.manualScore,
      status: a.status,
      durationSeconds,
      submittedAt: a.submittedAt?.toISOString() ?? null,
    });
  }

  const summaries: StudentSummaryDTO[] = [];
  for (const entry of byStudent.values()) {
    entry.attempts.sort((x, y) => y.attemptNumber - x.attemptNumber);
    entry.attemptCount = entry.attempts.length;
    const scores = entry.attempts.map((x) => x.totalScore);
    entry.bestScore = Number(Math.max(...scores).toFixed(2));
    entry.latestScore = Number(entry.attempts[0]!.totalScore.toFixed(2));
    entry.averageScore = Number(
      (scores.reduce((acc, v) => acc + v, 0) / scores.length).toFixed(2)
    );
    entry.latestSubmittedAt = entry.attempts[0]?.submittedAt ?? null;
    const durations = entry.attempts
      .map((x) => x.durationSeconds)
      .filter((d): d is number => d !== null);
    entry.avgDurationSeconds =
      durations.length > 0
        ? Math.round(durations.reduce((acc, d) => acc + d, 0) / durations.length)
        : null;
    summaries.push(entry);
  }

  summaries.sort((a, b) => b.bestScore - a.bestScore || b.attemptCount - a.attemptCount);
  return summaries;
}

export function buildQuestionAnalytics(
  questions: Array<{
    id: string;
    orderIndex: number;
    type: QuestionType;
    points: number;
    contentHtml: string;
    choices: Array<{ id: string; isCorrect: boolean }>;
  }>,
  attempts: Array<{
    answers: Array<{ revisionQuestionId: string; selectedChoiceIds: string[] }>;
  }>
): QuestionAnalyticsDTO[] {
  const answerLookup = attempts.map(
    (a) => new Map(a.answers.map((ans) => [ans.revisionQuestionId, ans.selectedChoiceIds]))
  );

  return questions
    .filter((q) => q.type !== QuestionType.ESSAY)
    .map((q) => {
      const correctIds = q.choices.filter((c) => c.isCorrect).map((c) => c.id);
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      for (const ansMap of answerLookup) {
        const selected = ansMap.get(q.id) ?? [];
        if (selected.length === 0) {
          unansweredCount += 1;
        } else {
          const earned = gradeObjectiveQuestion({
            type: q.type,
            points: q.points,
            correctChoiceIds: correctIds,
            selectedChoiceIds: selected,
          });
          if (q.points > 0 && earned >= q.points) {
            correctCount += 1;
          } else {
            incorrectCount += 1;
          }
        }
      }

      const total = attempts.length;
      const correctRate = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const plain = q.contentHtml
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/\s+/g, " ")
        .trim();
      const contentPreview = plain.length > 110 ? `${plain.slice(0, 107)}...` : plain || "(Câu hỏi hình ảnh)";

      return {
        questionId: q.id,
        orderIndex: q.orderIndex,
        type: q.type,
        points: q.points,
        contentPreview,
        correctCount,
        incorrectCount,
        unansweredCount,
        correctRate,
      };
    });
}

export const gradingService = {
  async listTeacherGradingOverview(principal: Principal) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới xem được danh sách chấm bài.", 403);
    }
    return prisma.assignment.findMany({
      where: {
        OR: [
          { class: { ownerId: principal.id } },
          { revision: { exam: { ownerId: principal.id } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        class: { select: { id: true, name: true } },
        _count: { select: { attempts: { where: { isPreview: false } } } },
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
          where: { isPreview: false },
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
          assignment: {
            OR: [
              { class: { ownerId: principal.id } },
              { revision: { exam: { ownerId: principal.id } } },
            ],
          },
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
      where: { assignmentId: attempt.assignmentId, studentId: attempt.studentId, isPreview: false },
    });
    const now = new Date();
    const inWindow = now >= attempt.assignment.openAt && now <= attempt.assignment.closeAt;
    const canRetry = attempt.isPreview
      ? true
      : inWindow &&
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

    const siblingAttemptsRaw = await prisma.attempt.findMany({
      where: {
        assignmentId: attempt.assignmentId,
        studentId: attempt.studentId,
        isPreview: attempt.isPreview,
        status: { not: AttemptStatus.IN_PROGRESS },
      },
      orderBy: { attemptNumber: "asc" },
      select: {
        id: true,
        attemptNumber: true,
        totalScore: true,
        submittedAt: true,
        status: true,
      },
    });

    return {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      isPreview: attempt.isPreview,
      attemptNumber: attempt.attemptNumber,
      siblingAttempts: siblingAttemptsRaw.map((s) => ({
        id: s.id,
        attemptNumber: s.attemptNumber,
        totalScore: s.totalScore ?? 0,
        submittedAt: s.submittedAt?.toISOString() ?? null,
        status: s.status,
      })),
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
          where: { isPreview: false, status: { not: AttemptStatus.IN_PROGRESS } },
          include: {
            student: { select: { id: true, name: true, email: true, isGuest: true } },
            answers: true,
          },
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

    const studentSummaries = buildStudentSummaries(assignment.attempts);
    const questionAnalytics = buildQuestionAnalytics(
      assignment.revision.questions,
      assignment.attempts
    );
    const uniqueSubmittedCount = submittedUserIds.size;
    const passCount = studentSummaries.filter((s) => s.bestScore >= maxPoints * 0.5).length;
    const passRate =
      uniqueSubmittedCount > 0 ? Math.round((passCount / uniqueSubmittedCount) * 100) : 0;

    return {
      assignmentTitle: assignment.title,
      submittedCount: uniqueSubmittedCount,
      uniqueSubmittedCount,
      totalAttempts: assignment.attempts.length,
      totalStudents: members.length,
      maxPoints,
      passRate,
      average: Number(average.toFixed(2)),
      highest: Number(highest.toFixed(2)),
      lowest: Number(lowest.toFixed(2)),
      distribution: buckets,
      missingStudents,
      studentSummaries,
      questionAnalytics,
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
