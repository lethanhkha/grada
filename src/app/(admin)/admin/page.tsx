import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getOptionalPrincipal } from "@/server/access/guards";
import { AdminDashboardClient } from "@/features/admin/AdminDashboardClient";

export default async function AdminPage() {
  const principal = await getOptionalPrincipal();
  if (!principal) redirect("/login");
  if (principal.role !== Role.ADMIN) redirect("/");
  return <AdminDashboardClient />;
}
