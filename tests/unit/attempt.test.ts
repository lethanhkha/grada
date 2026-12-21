import { describe, expect, it, vi, beforeEach } from "vitest";
import { AttemptStatus, QuestionType, Role } from "@prisma/client";
import { deterministicShuffle } from "@/server/lib/shuffle";
import { gradeObjectiveQuestion } from "@/server/lib/grading";
import {
  ATTEMPT_DEADLINE_GRACE_MS,
  attemptService,
  computeDeadlineAt,
} from "@/server/services/attemptService";
import { prisma } from "@/lib/prisma";

describe("Slice 5 — Phòng thi OMR, Chống rò đáp án & Chấm tự động", () => {
  const studentA = {
    id: "stu-a",
    email: "a@grada.vn",
    name: "Võ Thanh Hằng",
    role: Role.STUDENT,
    emailVerified: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("TC-25: deterministicShuffle tái hiện chính xác thứ tự theo seed", () => {
    const items = ["Q1", "Q2", "Q3", "Q4", "Q5"];
    const first = deterministicShuffle(items, "seed-xyz");
    const second = deterministicShuffle(items, "seed-xyz");
    expect(first).toEqual(second);
    expect(first.sort()).toEqual([...items].sort());
  });

  it("TC-31: chấm tự động đúng cho 1 đáp án, nhiều đáp án và Đúng/Sai", () => {
    expect(
      gradeObjectiveQuestion({
        type: QuestionType.SINGLE_CHOICE,
        points: 2,
        correctChoiceIds: ["c1"],
        selectedChoiceIds: ["c1"],
      })
    ).toBe(2);

    // Nhiều đáp án: thiếu 1 hoặc chọn thừa -> 0 điểm
    expect(
      gradeObjectiveQuestion({
        type: QuestionType.MULTIPLE_CHOICE,
        points: 3,
        correctChoiceIds: ["c1", "c2"],
        selectedChoiceIds: ["c1"],
      })
    ).toBe(0);

    expect(
      gradeObjectiveQuestion({
        type: QuestionType.MULTIPLE_CHOICE,
        points: 3,
        correctChoiceIds: ["c1", "c2"],
        selectedChoiceIds: ["c2", "c1"],
      })
    ).toBe(3);
  });

  it("TC-26 (Anti-Leak): DTO phòng thi tuyệt đối không chứa isCorrect hoặc explanation", async () => {
    vi.spyOn(prisma.attempt, "findFirst").mockResolvedValue({
      id: "att-1",
      studentId: studentA.id,
      startedAt: new Date("2026-12-21T08:00:00Z"),
      deadlineAt: new Date("2026-12-21T08:45:00Z"),
      status: AttemptStatus.IN_PROGRESS,
      shuffleSeed: "seed-123",
      answers: [],
      assignment: {
        title: "Giữa kỳ Vật lý",
        revision: {
          shuffleQuestions: true,
          shuffleChoices: true,
          questions: [
            {
              id: "rq-1",
              type: QuestionType.SINGLE_CHOICE,
              contentHtml: "<p>Chu kỳ con lắc đơn?</p>",
              explanation: "BÍ MẬT KHÔNG ĐƯỢC LỘ",
              points: 1,
              choices: [
                { id: "ch-1", content: "2,0 s" },
                { id: "ch-2", content: "1,0 s" },
              ],
            },
          ],
        },
      },
    } as never);

    const dto = await attemptService.getStudentExamDto(studentA, "att-1");
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain("isCorrect");
    expect(serialized).not.toContain("explanation");
    expect(serialized).not.toContain("BÍ MẬT KHÔNG ĐƯỢC LỘ");
  });

  it("TC-27 & TC-29: computeDeadlineAt chặn bởi closeAt và từ chối lưu sau deadline + 5s", async () => {
    const start = new Date("2026-12-21T08:30:00Z");
    const closeAt = new Date("2026-12-21T09:00:00Z");
    const deadline = computeDeadlineAt(start, 45, closeAt);
    expect(deadline.toISOString()).toBe(closeAt.toISOString());

    const expiredDeadline = new Date(Date.now() - ATTEMPT_DEADLINE_GRACE_MS - 2000);
    vi.spyOn(prisma.attempt, "findFirst").mockResolvedValue({
      id: "att-expired",
      status: AttemptStatus.IN_PROGRESS,
      deadlineAt: expiredDeadline,
      assignment: { revisionId: "rev-1" },
    } as never);

    await expect(
      attemptService.saveAnswer(studentA, "att-expired", "rq-1", {
        selectedChoiceIds: ["ch-1"],
      })
    ).rejects.toMatchObject({ code: "ATTEMPT_DEADLINE_PASSED", status: 409 });
  });
});
