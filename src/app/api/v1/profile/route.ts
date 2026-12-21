import { AttemptStatus, MemberStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Họ và tên phải có ít nhất 2 ký tự.")
    .max(80, "Họ và tên tối đa 80 ký tự."),
});

export async function GET() {
  try {
    const principal = await requireUser();

    const user = await prisma.user.findUnique({
      where: { id: principal.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        createdAt: true,
        accounts: {
          select: { providerId: true },
        },
      },
    });

    if (!user) {
      return jsonOk({ profile: null }, 404);
    }

    const hasPassword = user.accounts.some((acc) => acc.providerId === "credential");

    let stats: Array<{ label: string; value: number }> = [];
    if (user.role === Role.TEACHER || user.role === Role.ADMIN) {
      const [classesCount, examsCount, questionsCount] = await Promise.all([
        prisma.class.count({ where: { ownerId: user.id } }),
        prisma.exam.count({ where: { ownerId: user.id } }),
        prisma.question.count({ where: { ownerId: user.id } }),
      ]);
      stats = [
        { label: "Lớp học", value: classesCount },
        { label: "Đề thi", value: examsCount },
        { label: "Câu hỏi", value: questionsCount },
      ];
    } else {
      const [classesCount, attemptsCount] = await Promise.all([
        prisma.classMember.count({
          where: { userId: user.id, status: MemberStatus.APPROVED },
        }),
        prisma.attempt.count({
          where: {
            studentId: user.id,
            status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.GRADED] },
          },
        }),
      ]);
      stats = [
        { label: "Lớp đã vào", value: classesCount },
        { label: "Bài đã nộp", value: attemptsCount },
      ];
    }

    return jsonOk({
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        hasPassword,
        stats,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const principal = await requireUser();
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: principal.id },
      data: { name: parsed.name },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
      },
    });

    return jsonOk({ profile: updated });
  } catch (err) {
    return jsonError(err);
  }
}
