import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { ArrowRight, PenLine } from "lucide-react";
import { getOptionalPrincipal } from "@/server/access/guards";
import { gradingService } from "@/server/services/gradingService";
import { EmptyState } from "@/components/ui/States";

export default async function TeacherGradingListPage() {
  const principal = await getOptionalPrincipal();
  if (!principal || (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN)) {
    redirect("/login");
  }

  const assignments = await gradingService.listTeacherGradingOverview(principal);

  return (
    <div className="space-y-6">
      <div className="border-b border-paper-rule pb-4">
        <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
          Chấm bài & Thống kê
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Chọn bài giao để chấm tự luận bút đỏ, xem phân bố điểm và xuất bảng điểm CSV.
        </p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title="Chưa có bài giao nào"
          description="Hãy xuất bản đề thi và giao cho lớp học để bắt đầu thu bài và chấm điểm."
        />
      ) : (
        <div className="divide-y divide-paper-rule rounded border border-paper-rule bg-paper-sheet">
          {assignments.map((a) => (
            <Link
              key={a.id}
              href={`/teacher/assignments/${a.id}`}
              className="flex items-center justify-between p-4 hover:bg-paper-canvas"
            >
              <div className="flex items-center gap-3">
                <PenLine className="h-4 w-4 text-accent-red" />
                <div>
                  <p className="font-medium text-ink-primary">{a.title}</p>
                  <p className="text-xs text-ink-secondary">{a.class?.name ?? "Link thi trực tiếp"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-ink-secondary">
                <span className="font-mono-num">{a._count.attempts} lượt nộp</span>
                <ArrowRight className="h-4 w-4 text-accent-teal" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
