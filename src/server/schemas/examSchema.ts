import { z } from "zod";

export const examQuestionItemSchema = z.object({
  questionId: z.string().min(1),
  points: z.number().positive("Điểm câu hỏi phải lớn hơn 0.").max(100),
});

export const createExamSchema = z.object({
  title: z.string().trim().min(2, "Tên đề thi phải có ít nhất 2 ký tự.").max(160),
  description: z.string().trim().max(1000).optional(),
  shuffleQuestions: z.boolean().default(false),
  shuffleChoices: z.boolean().default(false),
  items: z.array(examQuestionItemSchema).min(1, "Đề thi phải có ít nhất 1 câu hỏi.").max(200),
});

export const createAssignmentSchema = z
  .object({
    classId: z.string().min(1).optional().nullable(),
    revisionId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    openAt: z.string().datetime(),
    closeAt: z.string().datetime(),
    durationMinutes: z.number().int().min(1).max(360),
    maxAttempts: z.number().int().min(0).max(99).default(1),
    allowLate: z.boolean().default(false),
    allowGuest: z.boolean().default(false),
    resultVisibility: z.enum(["IMMEDIATE", "AFTER_CLOSE", "NEVER"]).default("IMMEDIATE"),
  })
  .refine((v) => new Date(v.closeAt) > new Date(v.openAt), {
    message: "Thời gian đóng bài phải sau thời gian mở bài.",
  });

const composeChoiceSchema = z.object({
  content: z.string().trim().min(1, "Nội dung đáp án không được trống.").max(2000),
  isCorrect: z.boolean(),
});

export const composeQuestionInputSchema = z
  .object({
    questionId: z.string().min(1).optional(),
    type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "ESSAY"]),
    topic: z.string().trim().min(1).max(100).default("Tổng hợp"),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
    contentHtml: z.string().trim().min(1, "Nội dung câu hỏi không được trống.").max(15000),
    explanation: z.string().trim().max(5000).optional(),
    points: z.number().positive("Điểm câu hỏi phải lớn hơn 0.").max(100),
    choices: z.array(composeChoiceSchema).max(10).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.questionId) return;
    if (val.type === "ESSAY") return;
    if (val.choices.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Câu hỏi trắc nghiệm phải có ít nhất 2 phương án.",
      });
      return;
    }
    const correctCount = val.choices.filter((c) => c.isCorrect).length;
    if (val.type === "SINGLE_CHOICE" || val.type === "TRUE_FALSE") {
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Câu 1 đáp án hoặc Đúng/Sai phải có đúng 1 đáp án đúng.",
        });
      }
    } else if (val.type === "MULTIPLE_CHOICE" && correctCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Câu nhiều đáp án phải có ít nhất 1 đáp án đúng.",
      });
    }
  });

export const composeExamSchema = z.object({
  title: z.string().trim().min(2, "Tên đề thi phải có ít nhất 2 ký tự.").max(160),
  description: z.string().trim().max(1000).optional(),
  shuffleQuestions: z.boolean().default(false),
  shuffleChoices: z.boolean().default(false),
  publishNow: z.boolean().default(false),
  questions: z
    .array(composeQuestionInputSchema)
    .min(1, "Đề thi phải có ít nhất 1 câu hỏi.")
    .max(200),
});
