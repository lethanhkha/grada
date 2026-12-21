import { redirect } from "next/navigation";
import { getOptionalPrincipal } from "@/server/access/guards";
import { classService } from "@/server/services/classService";
import { JoinClassClient } from "@/features/classes/JoinClassClient";

export default async function JoinByCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const principal = await getOptionalPrincipal();
  if (!principal) {
    redirect(`/login?next=${encodeURIComponent(`/join/${code}`)}`);
  }

  let initialError: string | null = null;
  let joinedClassName: string | null = null;
  let pendingApproval = false;

  try {
    const result = await classService.joinByCode(principal, code.toUpperCase(), "link");
    joinedClassName = result.className;
    pendingApproval = result.status === "PENDING";
  } catch (err) {
    initialError = err instanceof Error ? err.message : "Không thể tham gia lớp bằng liên kết này.";
  }

  return (
    <JoinClassClient
      code={code.toUpperCase()}
      joinedClassName={joinedClassName}
      pendingApproval={pendingApproval}
      error={initialError}
    />
  );
}
