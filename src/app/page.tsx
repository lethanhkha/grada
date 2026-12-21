import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getOptionalPrincipal } from "@/server/access/guards";

export default async function HomePage() {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    redirect("/login");
  }
  if (principal.role === Role.ADMIN) {
    redirect("/admin");
  }
  if (principal.role === Role.TEACHER) {
    redirect("/teacher");
  }
  redirect("/student");
}
