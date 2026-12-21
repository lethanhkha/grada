import { requireUser } from "@/server/access/guards";
import { jsonError, jsonOk } from "@/server/http/response";
import { classService } from "@/server/services/classService";
import { prisma } from "@/lib/prisma";
import { MemberStatus } from "@prisma/client";

export async function GET() {
  try {
    const principal = await requireUser();
    const memberships = await classService.listStudentClasses(principal);
    const classIds = memberships.map((m) => m.class.id);

    const assignments =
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
            select: {
              id: true,
              title: true,
              openAt: true,
              closeAt: true,
              durationMinutes: true,
              maxAttempts: true,
              class: { select: { id: true, name: true } },
              attempts: {
                where: { studentId: principal.id },
                orderBy: { attemptNumber: "desc" },
                select: {
                  id: true,
                  attemptNumber: true,
                  status: true,
                  totalScore: true,
                },
              },
            },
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
    });
  } catch (err) {
    return jsonError(err);
  }
}
