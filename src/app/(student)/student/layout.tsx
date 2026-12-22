import { redirect } from "next/navigation";
import { StudentShell } from "@/components/layout/StudentShell";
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

  return (
    <StudentShell
      studentName={principal.name}
      studentEmail={principal.email}
      studentRole={principal.role}
      emailVerified={principal.emailVerified}
    >
      {children}
    </StudentShell>
  );
}
