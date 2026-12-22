"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { extractClassJoinCode } from "@/lib/class-join-code";
import { FAST_TRANSITION } from "@/lib/motion";

type StudentClass = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  teacherName: string;
};

type StudentAssignment = {
  id: string;
  title: string;
  openAt: string;
  closeAt: string;
  durationMinutes: number;
  maxAttempts: number;
  class: { id: string; name: string };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
    totalScore: number | null;
  }>;
};

export function StudentDashboardClient() {
  const router = useRouter();
  const [classes, setClasses] = React.useState<StudentClass[]>([]);
  const [assignments, setAssignments] = React.useState<StudentAssignment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [joinCode, setJoinCode] = React.useState("");
  const [joining, setJoining] = React.useState(false);
  const [joinMessage, setJoinMessage] = React.useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [startingId, setStartingId] = React.useState<string | null>(null);
  const joiningRef = React.useRef(false);
  const startingRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/student/assignments");
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được danh sách lớp.");
        return;
      }
      setClasses(data.classes ?? []);
      setAssignments(data.assignments ?? []);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCode = extractClassJoinCode(joinCode);
    if (!normalizedCode || joiningRef.current) return;
    setJoinCode(normalizedCode);
    joiningRef.current = true;
    setJoining(true);
    setJoinMessage(null);
    try {
      const res = await fetch("/api/v1/class-joins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalizedCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinMessage({
          type: "err",
          text: data?.error?.message || "Mã lớp không hợp lệ.",
        });
        return;
      }
      setJoinCode("");
      setJoinMessage({
        type: "ok",
        text:
          data.status === "PENDING"
            ? `Đã gửi yêu cầu vào lớp "${data.className}". Chờ giảng viên duyệt.`
            : `Đã tham gia lớp "${data.className}".`,
      });
      load();
    } catch {
      setJoinMessage({ type: "err", text: "Không thể kết nối máy chủ." });
    } finally {
      joiningRef.current = false;
      setJoining(false);
    }
  };

  const handleStartExam = async (assignmentId: string) => {
    if (startingRef.current) return;
    startingRef.current = true;
    setStartingId(assignmentId);
    let navigating = false;
    try {
      const res = await fetch(`/api/v1/assignments/${assignmentId}/attempts`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinMessage({
          type: "err",
          text: data?.error?.message || "Không thể bắt đầu làm bài.",
        });
        return;
      }
      navigating = true;
      router.push(`/student/exam/${data.attempt.id}`);
    } catch {
      setJoinMessage({ type: "err", text: "Không thể kết nối phòng thi." });
    } finally {
      if (!navigating) {
        startingRef.current = false;
        setStartingId(null);
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Thanh tham gia lớp bằng mã */}
      <section className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5">
        <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Tham gia lớp học bằng mã"
              placeholder="Nhập mã lớp (VD: GRD-05F87E) hoặc dán link mời"
              value={joinCode}
              onChange={(e) => {
                const raw = e.target.value;
                if (/\/join\/|^https?:\/\//i.test(raw)) {
                  setJoinCode(extractClassJoinCode(raw));
                } else {
                  setJoinCode(raw.toUpperCase());
                }
              }}
              className="font-mono-num uppercase"
            />
          </div>
          <Button type="submit" disabled={joining}>
            {joining ? "Đang kiểm tra..." : "Tham gia lớp"}
          </Button>
        </form>
        <AnimatePresence>
          {joinMessage ? (
            <m.p
              key={joinMessage.text}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={FAST_TRANSITION}
              className={`mt-2.5 text-xs font-medium ${
                joinMessage.type === "ok" ? "text-[#2D6A4F]" : "text-[#B9382C]"
              }`}
            >
              {joinMessage.text}
            </m.p>
          ) : null}
        </AnimatePresence>
      </section>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <section className="space-y-3">
            <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">
              Lớp học đã tham gia
            </h1>
            {classes.length === 0 ? (
              <EmptyState
                title="Bạn chưa tham gia lớp học nào"
                description="Nhập mã lớp do giảng viên cung cấp ở thanh phía trên hoặc mở trực tiếp link mời lớp."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="rounded border border-[#E4DDD0] border-t-2 border-t-[#0F3D3E] bg-[#FFFDF9] p-5 transition-colors duration-150 hover:border-[#CFC6B6]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <BookOpen className="h-4 w-4 shrink-0 text-[#0F3D3E]" strokeWidth={1.75} />
                      <code className="font-mono-num text-xs text-[#57534E]">{cls.joinCode}</code>
                    </div>
                    <h2 className="mt-3 font-editorial text-lg font-semibold text-[#1A1918]">
                      {cls.name}
                    </h2>
                    <p className="mt-1 text-xs text-[#57534E]">Giảng viên: {cls.teacherName}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-[#1A1918]">
              Bài thi được giao
            </h2>
            {assignments.length === 0 ? (
              <EmptyState
                title="Chưa có bài thi nào"
                description="Khi giảng viên giao bài kiểm tra cho lớp bạn tham gia, danh sách sẽ hiển thị tại đây."
              />
            ) : (
              <div className="overflow-x-auto rounded border border-[#E4DDD0] bg-[#FFFDF9]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E4DDD0] bg-[#F2ECE1] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                    <tr>
                      <th className="px-4 py-3">Tên bài thi</th>
                      <th className="px-4 py-3">Lớp</th>
                      <th className="px-4 py-3">Thời lượng</th>
                      <th className="px-4 py-3">Lượt còn lại</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4DDD0]">
                    {assignments.map((a) => {
                      const now = Date.now();
                      const openAt = new Date(a.openAt).getTime();
                      const closeAt = new Date(a.closeAt).getTime();
                      const inProgress = a.attempts.find((at) => at.status === "IN_PROGRESS");
                      const lastSubmitted = a.attempts.find((at) => at.status !== "IN_PROGRESS");
                      const remaining = Math.max(0, a.maxAttempts - a.attempts.length);
                      const isOpen = now >= openAt && now <= closeAt;

                      return (
                        <tr key={a.id} className="transition-colors duration-150 hover:bg-[#FAF7F2]/80">
                          <td className="px-4 py-3.5 font-medium text-[#1A1918]">{a.title}</td>
                          <td className="px-4 py-3.5 text-[#57534E]">{a.class.name}</td>
                          <td className="font-mono-num px-4 py-3.5 text-[#57534E]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {a.durationMinutes} phút
                            </span>
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-[#57534E]">
                            {a.maxAttempts === 0 ? "Không giới hạn" : `${remaining}/${a.maxAttempts}`}
                          </td>
                          <td className="px-4 py-3.5">
                            {inProgress ? (
                              <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-xs font-medium text-[#B45309]">
                                Đang làm dở
                              </span>
                            ) : now < openAt ? (
                              <span className="rounded bg-[#F2ECE1] px-2 py-0.5 text-xs font-medium text-[#57534E]">
                                Sắp mở
                              </span>
                            ) : now > closeAt ? (
                              <span className="rounded bg-[#F2ECE1] px-2 py-0.5 text-xs font-medium text-[#57534E]">
                                Đã đóng
                              </span>
                            ) : (
                              <span className="rounded bg-[#E8F3EC] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">
                                Đang mở
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {lastSubmitted ? (
                                <Link href={`/student/results/${lastSubmitted.id}`}>
                                  <Button size="sm" variant="secondary">
                                    Xem kết quả
                                  </Button>
                                </Link>
                              ) : null}
                              {inProgress || (isOpen && (a.maxAttempts === 0 || remaining > 0)) ? (
                                <Button
                                  size="sm"
                                  disabled={startingId === a.id}
                                  onClick={() => handleStartExam(a.id)}
                                  className="group"
                                >
                                  {inProgress ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
                                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
