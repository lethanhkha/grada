"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, UserX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type ClassDetail = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  members: Array<{
    id: string;
    status: "PENDING" | "APPROVED" | "REMOVED";
    joinedAt: string;
    user: { id: string; name: string; email: string };
  }>;
  assignments: Array<{
    id: string;
    title: string;
    openAt: string;
    closeAt: string;
    durationMinutes: number;
    _count: { attempts: number };
  }>;
};

export default function TeacherClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cls, setCls] = React.useState<ClassDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/classes/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được chi tiết lớp.");
        return;
      }
      setCls(data.class);
    } catch {
      setError("Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleMemberAction = async (memberId: string, status: "APPROVED" | "REMOVED") => {
    const res = await fetch(`/api/v1/classes/${id}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !cls) return <ErrorState message={error || "Không tìm thấy lớp."} onRetry={load} />;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/teacher/classes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#0F3D3E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại danh sách lớp
        </Link>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E4DDD0] pb-4">
          <div>
            <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">{cls.name}</h1>
            {cls.description ? (
              <p className="mt-1 text-sm text-[#57534E]">{cls.description}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#57534E]">Mã lớp:</span>
            <code className="font-mono-num rounded border border-[#E4DDD0] bg-[#FFFDF9] px-2.5 py-1 text-sm font-semibold text-[#0F3D3E]">
              {cls.joinCode}
            </code>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-[#1A1918]">
          Thành viên ({cls.members.length})
        </h2>
        <div className="overflow-x-auto rounded border border-[#E4DDD0] bg-[#FFFDF9]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD0] bg-[#F2ECE1] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              <tr>
                <th className="px-4 py-3">Họ tên</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD0]">
              {cls.members.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#57534E]">
                    Chưa có học sinh nào tham gia lớp.
                  </td>
                </tr>
              ) : (
                cls.members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-[#1A1918]">{m.user.name}</td>
                    <td className="px-4 py-3 text-[#57534E]">{m.user.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          m.status === "APPROVED"
                            ? "bg-[#E8F3EC] text-[#2D6A4F]"
                            : "bg-[#FEF3C7] text-[#B45309]"
                        }`}
                      >
                        {m.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {m.status === "PENDING" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleMemberAction(m.id, "APPROVED")}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Duyệt
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleMemberAction(m.id, "REMOVED")}
                          className="text-[#B9382C]"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          Xóa
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl font-semibold text-[#1A1918]">
            Bài thi đã giao ({cls.assignments.length})
          </h2>
          <Link href="/teacher/exams" className="text-sm font-medium text-[#0F3D3E] hover:underline">
            + Giao đề từ kho đề thi
          </Link>
        </div>
        <div className="overflow-x-auto rounded border border-[#E4DDD0] bg-[#FFFDF9]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD0] bg-[#F2ECE1] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              <tr>
                <th className="px-4 py-3">Tên bài thi</th>
                <th className="px-4 py-3">Thời lượng</th>
                <th className="px-4 py-3">Lượt làm</th>
                <th className="px-4 py-3 text-right">Chấm & Thống kê</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD0]">
              {cls.assignments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#57534E]">
                    Chưa có bài thi nào được giao cho lớp này.
                  </td>
                </tr>
              ) : (
                cls.assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium text-[#1A1918]">{a.title}</td>
                    <td className="font-mono-num px-4 py-3 text-[#57534E]">
                      {a.durationMinutes} phút
                    </td>
                    <td className="font-mono-num px-4 py-3 text-[#57534E]">
                      {a._count.attempts}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/teacher/assignments/${a.id}`}
                        className="text-xs font-medium text-[#0F3D3E] hover:underline"
                      >
                        Mở sổ chấm & thống kê
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
