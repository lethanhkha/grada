import { redirect } from "next/navigation";
import { getOptionalPrincipal } from "@/server/access/guards";
import { ExamRoomClient } from "@/features/exam-room/ExamRoomClient";

export default async function ExamRoomPage() {
  const principal = await getOptionalPrincipal();
  if (!principal) {
    redirect("/login");
  }
  return <ExamRoomClient />;
}
