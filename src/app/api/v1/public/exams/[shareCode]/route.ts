import { prisma } from "@/lib/prisma";
import { getOptionalPrincipal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { getClientIp, jsonError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ shareCode: string }> }
) {
  try {
    await checkRateLimit({
      key: `public-exam-info:${getClientIp(request)}`,
      limit: 60,
      windowSeconds: 300,
      message: "Bạn truy cập quá nhanh. Vui lòng thử lại sau ít phút.",
    });

    const { shareCode } = await context.params;
    const principal = await getOptionalPrincipal();

    const assignment = await prisma.assignment.findUnique({
      where: { shareCode: shareCode.toUpperCase() },
      select: {
        id: true,
        title: true,
        shareCode: true,
        allowGuest: true,
        openAt: true,
        closeAt: true,
        durationMinutes: true,
        maxAttempts: true,
        class: {
          select: {
            name: true,
            owner: { select: { name: true } },
          },
        },
        revision: {
          select: {
            totalPoints: true,
            exam: {
              select: {
                owner: { select: { name: true } },
              },
            },
            _count: { select: { questions: true } },
          },
        },
      },
    });

    if (!assignment) {
      throw new AppError("NOT_FOUND", "Không tìm thấy bài thi hoặc link đã hết hiệu lực.", 404);
    }

    const now = new Date();
    const isOpen = now >= assignment.openAt && now <= assignment.closeAt;

    return jsonOk({
      exam: {
        assignmentId: assignment.id,
        title: assignment.title,
        shareCode: assignment.shareCode,
        allowGuest: assignment.allowGuest,
        openAt: assignment.openAt.toISOString(),
        closeAt: assignment.closeAt.toISOString(),
        durationMinutes: assignment.durationMinutes,
        maxAttempts: assignment.maxAttempts,
        questionCount: assignment.revision._count.questions,
        totalPoints: assignment.revision.totalPoints,
        teacherName:
          assignment.class?.owner.name ?? assignment.revision.exam.owner.name,
        className: assignment.class?.name ?? null,
        isOpen,
      },
      currentUser: principal
        ? { id: principal.id, name: principal.name, role: principal.role }
        : null,
    });
  } catch (err) {
    return jsonError(err);
  }
}
