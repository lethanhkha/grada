import { z } from "zod";

export const choiceInputSchema = z.object({
  content: z.string().trim().min(1, "Nội dung đáp án không được trống.").max(2000),
  isCorrect: z.boolean(),
});

export const createQuestionSchema = z
  .object({
    type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "ESSAY"]),
    topic: z.string().trim().min(1).max(100).default("Tổng hợp"),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
    contentHtml: z.string().trim().min(1, "Nội dung câu hỏi không được trống.").max(15000),
    explanation: z.string().trim().max(5000).optional(),
    tags: z.array(z.string().trim().max(40)).max(10).default([]),
    choices: z.array(choiceInputSchema).max(10).default([]),
  })
  .superRefine((val, ctx) => {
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
          message: "Câu 1 đáp án hoặc Đúng/Sai phải có đúng 1 phương án đúng.",
        });
      }
    } else if (val.type === "MULTIPLE_CHOICE" && correctCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Câu nhiều đáp án phải có ít nhất 1 phương án đúng.",
      });
    }
  });

export const questionFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "ESSAY"]).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  topic: z.string().trim().max(100).optional(),
});
