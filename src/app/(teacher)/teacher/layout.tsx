import { redirect } from "next/navigation";
import { AttemptStatus, Role } from "@prisma/client";
import { FixedTeacherSidebar } from "@/components/layout/FixedTeacherSidebar";
import { prisma } from "@/lib/prisma";
import { getOptionalPrincipal } from "@/server/access/guards";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    redirect("/login");
  }
  if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
    redirect("/student");
  }

  const pendingGradingCount = await prisma.attempt.count({
    where: {
      status: AttemptStatus.SUBMITTED,
      assignment: {
        class: { ownerId: principal.id },
        revision: {
          questions: { some: { type: "ESSAY" } },
        },
      },
    },
  });

  return (
    <div className="flex min-h-screen flex-col bg-paper-canvas lg:flex-row">
      <FixedTeacherSidebar
        teacherName={principal.name}
        teacherEmail={principal.email}
        teacherRole={principal.role}
        emailVerified={principal.emailVerified}
        pendingGradingCount={pendingGradingCount}
      />
      <main className="min-w-0 flex-1 px-4 py-5 pb-24 sm:px-8 sm:py-8 lg:pb-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
