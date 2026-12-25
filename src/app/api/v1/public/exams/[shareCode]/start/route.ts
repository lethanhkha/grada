import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AttemptStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { PRIVACY_POLICY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { getOptionalPrincipal } from "@/server/access/guards";
import { GUEST_COOKIE_NAME, signGuestToken } from "@/server/auth/guestToken";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, getClientIp, jsonError } from "@/server/http/response";
import { checkRateLimit } from "@/server/rate-limit";
import { computeDeadlineAt } from "@/server/services/attemptService";

const startPublicSchema = z.object({
  guestName: z.string().trim().min(2, "Vui lòng nhập họ tên (ít nhất 2 ký tự).").max(80).optional(),
  guestNote: z.string().trim().max(40).optional(),
  acceptedLegal: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ shareCode: string }> }
) {
  try {
    assertSameOrigin(request);
    const ip = getClientIp(request);
    const { shareCode } = await context.params;

    await checkRateLimit({
      key: `public-exam-start:${ip}:${shareCode.toUpperCase()}`,
      limit: 30,
      windowSeconds: 300,
      message: "Bạn gửi yêu cầu vào phòng thi quá nhanh. Vui lòng thử lại sau ít phút.",
    });

    const rawBody = await request.json().catch(() => ({}));
    const body = startPublicSchema.parse(rawBody);

    const assignment = await prisma.assignment.findUnique({
      where: { shareCode: shareCode.toUpperCase() },
      select: {
        id: true,
        openAt: true,
        closeAt: true,
        durationMinutes: true,
        maxAttempts: true,
        allowGuest: true,
        class: { select: { ownerId: true } },
        revision: { select: { exam: { select: { ownerId: true } } } },
      },
    });

    if (!assignment) {
      throw new AppError("NOT_FOUND", "Không tìm thấy bài thi.", 404);
    }

    const now = new Date();
    if (now < assignment.openAt || now > assignment.closeAt) {
      throw new AppError("ASSIGNMENT_NOT_OPEN", "Bài thi hiện chưa mở hoặc đã đóng.", 403);
    }

    let principal = await getOptionalPrincipal();
    let newGuestUserId: string | null = null;

    if (!principal) {
      if (!assignment.allowGuest) {
        throw new AppError(
          "UNAUTHENTICATED",
          "Bài thi này yêu cầu đăng nhập tài khoản Grada để tham gia.",
          401
        );
      }
      if (!body.guestName) {
        throw new AppError("VALIDATION_ERROR", "Vui lòng nhập họ và tên để bắt đầu làm bài.", 400);
      }
      if (body.acceptedLegal !== true) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Vui lòng đồng ý với Chính sách Bảo mật và Điều khoản Sử dụng trước khi bắt đầu.",
          400
        );
      }

      await checkRateLimit({
        key: `public-exam-guest-create:${ip}`,
        limit: 10,
        windowSeconds: 300,
        message: "Quá nhiều phiên khách từ địa chỉ mạng của bạn. Vui lòng thử lại sau 5 phút.",
      });

      const fullName = body.guestNote
        ? `${body.guestName} (${body.guestNote})`
        : body.guestName;

      const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

      const guestUser = await prisma.user.create({
        data: {
          name: fullName,
          email: `guest_${crypto.randomUUID()}@guest.grada.local`,
          role: Role.STUDENT,
          isGuest: true,
          emailVerified: false,
          consents: {
            create: {
              policyVersion: PRIVACY_POLICY_VERSION,
              termsVersion: TERMS_VERSION,
              purpose: "CORE_SERVICE",
              ipAddress: ip,
              userAgent,
              method: "GUEST_EXAM_FORM",
            },
          },
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerified: true,
        },
      });
      principal = guestUser;
      newGuestUserId = guestUser.id;
    }

    const isOwner =
      !newGuestUserId &&
      (assignment.class?.ownerId === principal.id ||
        assignment.revision.exam.ownerId === principal.id);

    const attempt = await prisma.$transaction(async (tx) => {
      const existing = await tx.attempt.findMany({
        where: { assignmentId: assignment.id, studentId: principal.id },
        orderBy: { attemptNumber: "desc" },
      });

      const inProgress = existing.find(
        (a) => a.status === AttemptStatus.IN_PROGRESS && a.isPreview === isOwner
      );
      if (inProgress) {
        return inProgress;
      }

      const realAttemptsCount = existing.filter((a) => !a.isPreview).length;
      if (!isOwner && assignment.maxAttempts > 0 && realAttemptsCount >= assignment.maxAttempts) {
        throw new AppError("ATTEMPT_LIMIT_REACHED", "Bạn đã sử dụng hết số lượt làm bài.", 409);
      }

      const deadlineAt = computeDeadlineAt(now, assignment.durationMinutes, assignment.closeAt);
      return tx.attempt.create({
        data: {
          assignmentId: assignment.id,
          studentId: principal.id,
          attemptNumber: (existing[0]?.attemptNumber ?? 0) + 1,
          startedAt: now,
          deadlineAt,
          status: AttemptStatus.IN_PROGRESS,
          isPreview: isOwner,
          shuffleSeed: crypto.randomBytes(16).toString("hex"),
        },
      });
    });

    const response = NextResponse.json({ attemptId: attempt.id }, { status: 201 });
    if (newGuestUserId) {
      response.cookies.set(GUEST_COOKIE_NAME, signGuestToken(newGuestUserId), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 86400,
      });
    }
    return response;
  } catch (err) {
    return jsonError(err);
  }
}
