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
      <div className="border-b border-[#E4DDD0] pb-4">
        <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">
          Chấm bài & Thống kê
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Chọn bài giao để chấm tự luận bút đỏ, xem phân bố điểm và xuất bảng điểm CSV.
        </p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title="Chưa có bài giao nào"
          description="Hãy xuất bản đề thi và giao cho lớp học để bắt đầu thu bài và chấm điểm."
        />
      ) : (
        <div className="divide-y divide-[#E4DDD0] rounded border border-[#E4DDD0] bg-[#FFFDF9]">
          {assignments.map((a) => (
            <Link
              key={a.id}
              href={`/teacher/assignments/${a.id}`}
              className="flex items-center justify-between p-4 hover:bg-[#FAF7F2]"
            >
              <div className="flex items-center gap-3">
                <PenLine className="h-4 w-4 text-[#B9382C]" />
                <div>
                  <p className="font-medium text-[#1A1918]">{a.title}</p>
                  <p className="text-xs text-[#57534E]">{a.class?.name ?? "Link thi trực tiếp"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-[#57534E]">
                <span className="font-mono-num">{a._count.attempts} lượt nộp</span>
                <ArrowRight className="h-4 w-4 text-[#0F3D3E]" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
