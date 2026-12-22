import { describe, expect, it } from "vitest";
import { AttemptStatus, QuestionType, ResultVisibility } from "@prisma/client";
import { buildCsv, sanitizeCsvCell } from "@/server/lib/csv";
import {
  buildQuestionAnalytics,
  buildStudentSummaries,
  canViewCorrectAnswers,
} from "@/server/services/gradingService";

describe("Slice 6 — Chấm bút đỏ, Visibility Policy & CSV Security", () => {
  it("TC-37: sanitizeCsvCell chặn CSV injection (=, +, -, @)", () => {
    expect(sanitizeCsvCell("=cmd|' /C calc'!A0")).toBe("\"'=cmd|' /C calc'!A0\"");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("\"'+SUM(A1:A2)\"");
    expect(sanitizeCsvCell("-1+1")).toBe("\"'-1+1\"");
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe("\"'@SUM(1,2)\"");

    const csv = buildCsv(["Họ tên", "Điểm"], [["=1+1", 9.5]]);
    expect(csv).toContain("\"'=1+1\"");
  });

  it("TC-35: canViewCorrectAnswers tuân thủ chặt chính sách hiển thị đáp án", () => {
    const closeAt = new Date("2026-12-21T12:00:00Z");
    const beforeClose = new Date("2026-12-21T11:00:00Z");
    const afterClose = new Date("2026-12-21T13:00:00Z");

    expect(canViewCorrectAnswers(ResultVisibility.IMMEDIATE, closeAt, beforeClose)).toBe(true);
    expect(canViewCorrectAnswers(ResultVisibility.AFTER_CLOSE, closeAt, beforeClose)).toBe(false);
    expect(canViewCorrectAnswers(ResultVisibility.AFTER_CLOSE, closeAt, afterClose)).toBe(true);
    expect(canViewCorrectAnswers(ResultVisibility.NEVER, closeAt, afterClose)).toBe(false);
  });

  it("buildStudentSummaries gom đúng nhiều lượt của cùng sinh viên", () => {
    const t0 = new Date("2026-12-22T08:00:00Z");
    const t1 = new Date("2026-12-22T08:10:00Z");
    const t2 = new Date("2026-12-22T09:00:00Z");
    const t3 = new Date("2026-12-22T09:05:00Z");

    const result = buildStudentSummaries([
      {
        id: "a1",
        studentId: "s1",
        attemptNumber: 1,
        status: AttemptStatus.GRADED,
        startedAt: t0,
        submittedAt: t1,
        autoScore: 6,
        manualScore: 0,
        totalScore: 6,
        student: { id: "s1", name: "Minh", email: "minh@grada.vn", isGuest: false },
      },
      {
        id: "a2",
        studentId: "s1",
        attemptNumber: 2,
        status: AttemptStatus.GRADED,
        startedAt: t2,
        submittedAt: t3,
        autoScore: 9,
        manualScore: 0,
        totalScore: 9,
        student: { id: "s1", name: "Minh", email: "minh@grada.vn", isGuest: false },
      },
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]?.attemptCount).toBe(2);
    expect(result[0]?.bestScore).toBe(9);
    expect(result[0]?.latestScore).toBe(9);
    expect(result[0]?.averageScore).toBe(7.5);
    expect(result[0]?.avgDurationSeconds).toBe(450);
  });

  it("buildQuestionAnalytics tính đúng tỉ lệ đúng / sai / bỏ trống theo từng câu", () => {
    const analytics = buildQuestionAnalytics(
      [
        {
          id: "q1",
          orderIndex: 0,
          type: QuestionType.SINGLE_CHOICE,
          points: 1,
          contentHtml: "<p>Câu hỏi 1</p>",
          choices: [
            { id: "c1", isCorrect: true },
            { id: "c2", isCorrect: false },
          ],
        },
      ],
      [
        { answers: [{ revisionQuestionId: "q1", selectedChoiceIds: ["c1"] }] },
        { answers: [{ revisionQuestionId: "q1", selectedChoiceIds: ["c2"] }] },
        { answers: [] },
      ]
    );

    expect(analytics).toHaveLength(1);
    expect(analytics[0]?.correctCount).toBe(1);
    expect(analytics[0]?.incorrectCount).toBe(1);
    expect(analytics[0]?.unansweredCount).toBe(1);
    expect(analytics[0]?.correctRate).toBe(33);
  });
});
