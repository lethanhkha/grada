import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { StudentHeader } from "@/components/layout/StudentHeader";
import { getOptionalPrincipal } from "@/server/access/guards";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    redirect("/login");
  }
  if (principal.role === Role.TEACHER) {
    redirect("/teacher");
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <StudentHeader
        studentName={principal.name}
        studentEmail={principal.email}
        studentRole={principal.role}
        emailVerified={principal.emailVerified}
      />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
