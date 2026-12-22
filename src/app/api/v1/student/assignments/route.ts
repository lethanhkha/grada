import { requireUser } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";
import { classService } from "@/server/services/classService";
import { prisma } from "@/lib/prisma";
import { MemberStatus } from "@prisma/client";

function mapAttempts(
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
    totalScore: number | null;
    startedAt: Date;
    submittedAt: Date | null;
  }>,
) {
  return attempts.map((at) => ({
    id: at.id,
    attemptNumber: at.attemptNumber,
    status: at.status,
    totalScore: at.totalScore !== null ? Number(at.totalScore) : null,
    startedAt: at.startedAt.toISOString(),
    submittedAt: at.submittedAt ? at.submittedAt.toISOString() : null,
    durationSeconds: at.submittedAt
      ? Math.max(0, Math.round((at.submittedAt.getTime() - at.startedAt.getTime()) / 1000))
      : null,
  }));
}

export async function GET() {
  try {
    const principal = await requireUser();
    const memberships = await classService.listStudentClasses(principal);
    const classIds = memberships.map((m) => m.class.id);

    const assignmentSelect = {
      id: true,
      title: true,
      shareCode: true,
      openAt: true,
      closeAt: true,
      durationMinutes: true,
      maxAttempts: true,
      class: { select: { id: true, name: true } },
      revision: {
        select: {
          totalPoints: true,
          _count: { select: { questions: true } },
        },
      },
      attempts: {
        where: { studentId: principal.id, isPreview: false },
        orderBy: { attemptNumber: "desc" as const },
        select: {
          id: true,
          attemptNumber: true,
          status: true,
          totalScore: true,
          startedAt: true,
          submittedAt: true,
        },
      },
    };

    const assignmentsRaw =
      classIds.length === 0
        ? []
        : await prisma.assignment.findMany({
            where: {
              classId: { in: classIds },
              class: {
                members: {
                  some: { userId: principal.id, status: MemberStatus.APPROVED },
                },
              },
            },
            orderBy: { closeAt: "asc" },
            select: assignmentSelect,
          });

    const classAssignmentIds = assignmentsRaw.map((a) => a.id);

    const linkAssignmentsRaw = await prisma.assignment.findMany({
      where: {
        ...(classAssignmentIds.length > 0 ? { id: { notIn: classAssignmentIds } } : {}),
        attempts: {
          some: { studentId: principal.id, isPreview: false },
        },
      },
      select: assignmentSelect,
    });

    const assignments = assignmentsRaw.map((a) => ({
      ...a,
      attempts: mapAttempts(a.attempts),
    }));

    const linkAssignments = linkAssignmentsRaw
      .map((a) => ({
        ...a,
        attempts: mapAttempts(a.attempts),
      }))
      .sort((a, b) => {
        const aTime = new Date(
          a.attempts[0]?.submittedAt ?? a.attempts[0]?.startedAt ?? 0,
        ).getTime();
        const bTime = new Date(
          b.attempts[0]?.submittedAt ?? b.attempts[0]?.startedAt ?? 0,
        ).getTime();
        return bTime - aTime;
      });

    return jsonOk({
      classes: memberships.map((m) => ({
        id: m.class.id,
        name: m.class.name,
        description: m.class.description,
        joinCode: m.class.joinCode,
        teacherName: m.class.owner.name,
      })),
      assignments,
      linkAssignments,
      userRole: principal.role,
    });
  } catch (err) {
    return jsonError(err);
  }
}
