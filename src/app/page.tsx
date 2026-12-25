import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getOptionalPrincipal } from "@/server/access/guards";
import { LandingPageClient } from "@/features/landing/LandingPageClient";

export default async function HomePage() {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    return <LandingPageClient />;
  }
  if (principal.role === Role.ADMIN) {
    redirect("/admin");
  }
  if (principal.role === Role.TEACHER) {
    redirect("/teacher");
  }
  redirect("/student");
}
