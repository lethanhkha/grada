import { Difficulty, Prisma, QuestionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const questionRepository = {
  async listByOwner(
    ownerId: string,
    filter: {
      q?: string;
      type?: QuestionType;
      difficulty?: Difficulty;
      topic?: string;
    }
  ) {
    const where: Prisma.QuestionWhereInput = {
      ownerId,
      isArchived: false,
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.difficulty ? { difficulty: filter.difficulty } : {}),
      ...(filter.topic ? { topic: { contains: filter.topic, mode: "insensitive" } } : {}),
      ...(filter.q
        ? {
            OR: [
              { contentHtml: { contains: filter.q, mode: "insensitive" } },
              { topic: { contains: filter.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return prisma.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        choices: { orderBy: { orderIndex: "asc" } },
      },
    });
  },

  async findOwnedById(id: string, ownerId: string) {
    return prisma.question.findFirst({
      where: { id, ownerId, isArchived: false },
      include: {
        choices: { orderBy: { orderIndex: "asc" } },
      },
    });
  },

  async create(data: {
    ownerId: string;
    type: QuestionType;
    topic: string;
    difficulty: Difficulty;
    contentHtml: string;
    explanation?: string;
    tags: string[];
    choices: Array<{ content: string; isCorrect: boolean }>;
  }) {
    return prisma.question.create({
      data: {
        ownerId: data.ownerId,
        type: data.type,
        topic: data.topic,
        difficulty: data.difficulty,
        contentHtml: data.contentHtml,
        explanation: data.explanation,
        tags: data.tags,
        choices: {
          create: data.choices.map((c, idx) => ({
            content: c.content,
            isCorrect: c.isCorrect,
            orderIndex: idx,
          })),
        },
      },
      include: {
        choices: { orderBy: { orderIndex: "asc" } },
      },
    });
  },

  async updateOwned(
    id: string,
    ownerId: string,
    data: {
      type: QuestionType;
      topic: string;
      difficulty: Difficulty;
      contentHtml: string;
      explanation?: string;
      tags: string[];
      choices: Array<{ content: string; isCorrect: boolean }>;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.question.findFirst({
        where: { id, ownerId, isArchived: false },
        select: { id: true },
      });
      if (!existing) return null;

      await tx.choice.deleteMany({ where: { questionId: id } });
      return tx.question.update({
        where: { id },
        data: {
          type: data.type,
          topic: data.topic,
          difficulty: data.difficulty,
          contentHtml: data.contentHtml,
          explanation: data.explanation,
          tags: data.tags,
          choices: {
            create: data.choices.map((c, idx) => ({
              content: c.content,
              isCorrect: c.isCorrect,
              orderIndex: idx,
            })),
          },
        },
        include: {
          choices: { orderBy: { orderIndex: "asc" } },
        },
      });
    });
  },

  async archiveOwned(id: string, ownerId: string) {
    const res = await prisma.question.updateMany({
      where: { id, ownerId, isArchived: false },
      data: { isArchived: true },
    });
    return res.count > 0;
  },
};
