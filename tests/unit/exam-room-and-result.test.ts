import { describe, expect, it } from "vitest";
import { QuestionType } from "@prisma/client";
import { applyChoiceShortcut, parseChoiceNumberKey } from "@/features/exam-room/examShortcuts";
import { classifyQuestionOutcome } from "@/server/services/gradingService";

describe("examShortcuts", () => {
  it("nhận phím số từ 1 đến 9 thành index 0..8 và bỏ qua phím khác", () => {
    expect(parseChoiceNumberKey("1")).toBe(0);
    expect(parseChoiceNumberKey("4")).toBe(3);
    expect(parseChoiceNumberKey("9")).toBe(8);
    expect(parseChoiceNumberKey("0")).toBeNull();
    expect(parseChoiceNumberKey("10")).toBeNull();
    expect(parseChoiceNumberKey("a")).toBeNull();
    expect(parseChoiceNumberKey("ArrowRight")).toBeNull();
  });

  it("chọn duy nhất 1 đáp án với SINGLE_CHOICE và TRUE_FALSE", () => {
    expect(applyChoiceShortcut("SINGLE_CHOICE", ["c1"], "c2")).toEqual(["c2"]);
    expect(applyChoiceShortcut("TRUE_FALSE", [], "c1")).toEqual(["c1"]);
  });

  it("bật/tắt nhiều đáp án với MULTIPLE_CHOICE", () => {
    const afterFirst = applyChoiceShortcut("MULTIPLE_CHOICE", [], "c1");
    expect(afterFirst).toEqual(["c1"]);

    const afterSecond = applyChoiceShortcut("MULTIPLE_CHOICE", afterFirst!, "c3");
    expect(afterSecond).toEqual(["c1", "c3"]);

    const afterToggleOff = applyChoiceShortcut("MULTIPLE_CHOICE", afterSecond!, "c1");
    expect(afterToggleOff).toEqual(["c3"]);
  });

  it("trả về null với câu tự luận ESSAY", () => {
    expect(applyChoiceShortcut("ESSAY", [], "c1")).toBeNull();
  });
});

describe("classifyQuestionOutcome", () => {
  it("phân loại đúng/sai/chưa làm/ẩn đáp án cho trắc nghiệm", () => {
    expect(
      classifyQuestionOutcome({
        type: QuestionType.SINGLE_CHOICE,
        canViewCorrectAnswers: true,
        selectedChoiceIds: [],
        essayText: null,
        earnedPoints: 0,
        maxPoints: 1,
        manualScore: null,
      })
    ).toBe("unanswered");

    expect(
      classifyQuestionOutcome({
        type: QuestionType.MULTIPLE_CHOICE,
        canViewCorrectAnswers: true,
        selectedChoiceIds: ["c1", "c2"],
        essayText: null,
        earnedPoints: 0.5,
        maxPoints: 0.5,
        manualScore: null,
      })
    ).toBe("correct");

    expect(
      classifyQuestionOutcome({
        type: QuestionType.MULTIPLE_CHOICE,
        canViewCorrectAnswers: true,
        selectedChoiceIds: ["c1"],
        essayText: null,
        earnedPoints: 0,
        maxPoints: 0.5,
        manualScore: null,
      })
    ).toBe("incorrect");

    expect(
      classifyQuestionOutcome({
        type: QuestionType.SINGLE_CHOICE,
        canViewCorrectAnswers: false,
        selectedChoiceIds: ["c1"],
        essayText: null,
        earnedPoints: null,
        maxPoints: 1,
        manualScore: null,
      })
    ).toBe("hidden");
  });

  it("phân loại đúng trạng thái câu tự luận ESSAY", () => {
    expect(
      classifyQuestionOutcome({
        type: QuestionType.ESSAY,
        canViewCorrectAnswers: true,
        selectedChoiceIds: [],
        essayText: "   ",
        earnedPoints: null,
        maxPoints: 2,
        manualScore: null,
      })
    ).toBe("unanswered");

    expect(
      classifyQuestionOutcome({
        type: QuestionType.ESSAY,
        canViewCorrectAnswers: true,
        selectedChoiceIds: [],
        essayText: "Bài làm của học sinh",
        earnedPoints: null,
        maxPoints: 2,
        manualScore: null,
      })
    ).toBe("pending_manual");

    expect(
      classifyQuestionOutcome({
        type: QuestionType.ESSAY,
        canViewCorrectAnswers: true,
        selectedChoiceIds: [],
        essayText: "Bài làm của học sinh",
        earnedPoints: 2,
        maxPoints: 2,
        manualScore: 2,
      })
    ).toBe("correct");
  });
});
