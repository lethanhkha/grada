import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { AttemptStatus, MemberStatus, Role } from "@prisma/client";
import { z } from "zod";
import { DELETE_ACCOUNT_CONFIRM_TEXT } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/access/guards";
import { GUEST_COOKIE_NAME } from "@/server/auth/guestToken";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, jsonError, jsonOk } from "@/server/http/response";
import { getUploadRootDir } from "@/server/storage/uploadStorage";

const deleteProfileSchema = z.object({
  confirmText: z
    .string()
    .trim()
    .refine((val) => val === DELETE_ACCOUNT_CONFIRM_TEXT, {
      message: `Vui lòng nhập chính xác "${DELETE_ACCOUNT_CONFIRM_TEXT}" để xác nhận xóa tài khoản.`,
    }),
});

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
    assertSameOrigin(request);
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

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireUser();

    if (principal.role === Role.ADMIN) {
      throw new AppError(
        "FORBIDDEN",
        "Tài khoản Quản trị viên không được tự xóa trực tiếp để đảm bảo an toàn vận hành.",
        403
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    deleteProfileSchema.parse(rawBody);

    const assets = await prisma.uploadedAsset.findMany({
      where: { ownerId: principal.id },
      select: { storedName: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.gradeHistory.deleteMany({ where: { editorId: principal.id } });
      await tx.grade.deleteMany({ where: { graderId: principal.id } });
      await tx.assignment.deleteMany({
        where: {
          OR: [
            { class: { ownerId: principal.id } },
            { revision: { exam: { ownerId: principal.id } } },
          ],
        },
      });
      await tx.exam.deleteMany({ where: { ownerId: principal.id } });
      await tx.user.delete({ where: { id: principal.id } });
    });

    const uploadRoot = getUploadRootDir();
    await Promise.all(
      assets.map((a) =>
        fs.unlink(path.join(uploadRoot, path.basename(a.storedName))).catch(() => {})
      )
    );

    const response = NextResponse.json(
      { deleted: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );

    response.cookies.set(GUEST_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set("better-auth.session_token", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set("__Secure-better-auth.session_token", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (err) {
    return jsonError(err);
  }
}
