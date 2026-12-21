import { Difficulty, QuestionType, Role } from "@prisma/client";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { sanitizeQuestionHtml, sanitizeChoiceContent } from "@/server/lib/sanitize";
import { questionRepository } from "@/server/repositories/questionRepository";
import { prisma } from "@/lib/prisma";

export const questionService = {
  async listQuestions(
    principal: Principal,
    filter: {
      q?: string;
      type?: QuestionType;
      difficulty?: Difficulty;
      topic?: string;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới có ngân hàng câu hỏi.", 403);
    }
    return questionRepository.listByOwner(principal.id, filter);
  },

  async createQuestion(
    principal: Principal,
    input: {
      type: QuestionType;
      topic: string;
      difficulty: Difficulty;
      contentHtml: string;
      explanation?: string;
      tags: string[];
      choices: Array<{ content: string; isCorrect: boolean }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được tạo câu hỏi.", 403);
    }

    const count = await prisma.question.count({
      where: { ownerId: principal.id, isArchived: false },
    });
    if (count >= 2000) {
      throw new AppError("CONFLICT", "Ngân hàng câu hỏi đã đạt giới hạn 2000 câu.", 409);
    }

    return questionRepository.create({
      ownerId: principal.id,
      type: input.type,
      topic: input.topic,
      difficulty: input.difficulty,
      contentHtml: sanitizeQuestionHtml(input.contentHtml),
      explanation: input.explanation ? sanitizeQuestionHtml(input.explanation) : undefined,
      tags: input.tags,
      choices:
        input.type === "ESSAY"
          ? []
          : input.choices.map((c) => ({
              content: sanitizeChoiceContent(c.content),
              isCorrect: c.isCorrect,
            })),
    });
  },

  async updateQuestion(
    principal: Principal,
    id: string,
    input: {
      type: QuestionType;
      topic: string;
      difficulty: Difficulty;
      contentHtml: string;
      explanation?: string;
      tags: string[];
      choices: Array<{ content: string; isCorrect: boolean }>;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền sửa câu hỏi.", 403);
    }

    const updated = await questionRepository.updateOwned(id, principal.id, {
      type: input.type,
      topic: input.topic,
      difficulty: input.difficulty,
      contentHtml: sanitizeQuestionHtml(input.contentHtml),
      explanation: input.explanation ? sanitizeQuestionHtml(input.explanation) : undefined,
      tags: input.tags,
      choices:
        input.type === "ESSAY"
          ? []
          : input.choices.map((c) => ({
              content: sanitizeChoiceContent(c.content),
              isCorrect: c.isCorrect,
            })),
    });

    if (!updated) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu hỏi.", 404);
    }
    return updated;
  },

  async deleteQuestion(principal: Principal, id: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền xóa câu hỏi.", 403);
    }
    const ok = await questionRepository.archiveOwned(id, principal.id);
    if (!ok) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu hỏi.", 404);
    }
    return { deleted: true };
  },
};
