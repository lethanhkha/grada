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
    classId: z.string().min(1),
    revisionId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    openAt: z.string().datetime(),
    closeAt: z.string().datetime(),
    durationMinutes: z.number().int().min(1).max(360),
    maxAttempts: z.number().int().min(1).max(20).default(1),
    allowLate: z.boolean().default(false),
    resultVisibility: z.enum(["IMMEDIATE", "AFTER_CLOSE", "NEVER"]).default("IMMEDIATE"),
  })
  .refine((v) => new Date(v.closeAt) > new Date(v.openAt), {
    message: "Thời gian đóng bài phải sau thời gian mở bài.",
  });
