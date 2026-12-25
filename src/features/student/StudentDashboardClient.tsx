"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Clock, Eye, FileText, History, Link2 } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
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
  shareCode?: string | null;
  openAt: string;
  closeAt: string;
  durationMinutes: number;
  maxAttempts: number;
  class: { id: string; name: string } | null;
  revision?: {
    totalPoints: number;
    _count: { questions: number };
  };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
    totalScore: number | null;
    startedAt?: string;
    submittedAt?: string | null;
    durationSeconds?: number | null;
  }>;
};

function formatAttemptDuration(sec: number | null): string {
  if (sec === null) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}p${String(s).padStart(2, "0")}s`;
}

export function StudentDashboardClient() {
  const router = useRouter();
  const [classes, setClasses] = React.useState<StudentClass[]>([]);
  const [assignments, setAssignments] = React.useState<StudentAssignment[]>([]);
  const [linkAssignments, setLinkAssignments] = React.useState<StudentAssignment[]>([]);
  const [userRole, setUserRole] = React.useState<"STUDENT" | "TEACHER" | "ADMIN" | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [joinCode, setJoinCode] = React.useState("");
  const [joining, setJoining] = React.useState(false);
  const [joinMessage, setJoinMessage] = React.useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [startingId, setStartingId] = React.useState<string | null>(null);
  const [previewAssignment, setPreviewAssignment] = React.useState<StudentAssignment | null>(null);
  const [historyAssignment, setHistoryAssignment] = React.useState<StudentAssignment | null>(null);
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
      setLinkAssignments(data.linkAssignments ?? []);
      setUserRole(data.userRole ?? null);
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

  const handleExamButtonClick = (a: StudentAssignment) => {
    const inProgress = a.attempts.find((at) => at.status === "IN_PROGRESS");
    if (inProgress) {
      router.push(`/student/exam/${inProgress.id}`);
      return;
    }
    if (a.shareCode) {
      router.push(`/exam/${a.shareCode}`);
      return;
    }
    setPreviewAssignment(a);
  };

  const renderAssignmentList = (items: StudentAssignment[], isLinkSection = false) => {
    const now = Date.now();
    return (
      <>
        {/* Card dọc trên Mobile */}
        <div className="space-y-3 md:hidden">
          {items.map((a) => {
            const openAt = new Date(a.openAt).getTime();
            const closeAt = new Date(a.closeAt).getTime();
            const inProgress = a.attempts.find((at) => at.status === "IN_PROGRESS");
            const submittedAttempts = a.attempts.filter((at) => at.status !== "IN_PROGRESS");
            const remaining = Math.max(0, a.maxAttempts - a.attempts.length);
            const isOpen = now >= openAt && now <= closeAt;
            const canStart =
              Boolean(inProgress) || (isOpen && (a.maxAttempts === 0 || remaining > 0));
            const sourceLabel = a.class?.name ?? "Link thi trực tiếp";

            return (
              <div
                key={a.id}
                className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 flex-1 text-sm font-semibold text-ink-primary break-words">
                    {a.title}
                  </h3>
                  {inProgress ? (
                    <span className="shrink-0 rounded bg-status-warn-tint px-2 py-0.5 text-[11px] font-medium text-status-warn">
                      Đang làm dở
                    </span>
                  ) : now < openAt ? (
                    <span className="shrink-0 rounded bg-paper-stone px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                      Sắp mở
                    </span>
                  ) : now > closeAt ? (
                    <span className="shrink-0 rounded bg-paper-stone px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                      Đã đóng
                    </span>
                  ) : (
                    <span className="shrink-0 rounded bg-status-save-tint px-2 py-0.5 text-[11px] font-medium text-status-save">
                      Đang mở
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    {isLinkSection && !a.class ? (
                      <Link2 className="h-3.5 w-3.5 text-accent-teal" />
                    ) : null}
                    {sourceLabel}
                  </span>
                  <span className="font-mono-num inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-accent-teal" />
                    {a.durationMinutes} phút
                  </span>
                  <span className="font-mono-num">
                    {a.maxAttempts === 0
                      ? "Không giới hạn lượt"
                      : `Còn ${remaining}/${a.maxAttempts} lượt`}
                  </span>
                </div>

                {submittedAttempts.length > 0 || canStart ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-paper-rule pt-3">
                    {canStart ? (
                      <Button
                        size="sm"
                        disabled={startingId === a.id}
                        onClick={() => handleExamButtonClick(a)}
                        className="flex-1"
                      >
                        {inProgress ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    {submittedAttempts.length === 1 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => router.push(`/student/results/${submittedAttempts[0].id}`)}
                        className={canStart ? "" : "flex-1"}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem kết quả
                      </Button>
                    ) : submittedAttempts.length >= 2 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setHistoryAssignment(a)}
                        className={canStart ? "" : "flex-1"}
                      >
                        <History className="h-3.5 w-3.5" />
                        Lịch sử ({submittedAttempts.length} lượt)
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Bảng trên Tablet / Desktop */}
        <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Tên bài thi</th>
                <th className="px-4 py-3">{isLinkSection ? "Nguồn" : "Lớp"}</th>
                <th className="px-4 py-3">Thời lượng</th>
                <th className="px-4 py-3">Lượt còn lại</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-rule">
              {items.map((a) => {
                const openAt = new Date(a.openAt).getTime();
                const closeAt = new Date(a.closeAt).getTime();
                const inProgress = a.attempts.find((at) => at.status === "IN_PROGRESS");
                const submittedAttempts = a.attempts.filter((at) => at.status !== "IN_PROGRESS");
                const remaining = Math.max(0, a.maxAttempts - a.attempts.length);
                const isOpen = now >= openAt && now <= closeAt;
                const canStart =
                  Boolean(inProgress) || (isOpen && (a.maxAttempts === 0 || remaining > 0));
                const sourceLabel = a.class?.name ?? "Link thi trực tiếp";

                return (
                  <tr key={a.id} className="transition-colors duration-150 hover:bg-paper-canvas/80">
                    <td className="px-4 py-3.5 font-medium text-ink-primary">{a.title}</td>
                    <td className="px-4 py-3.5 text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        {isLinkSection && !a.class ? (
                          <Link2 className="h-3.5 w-3.5 text-accent-teal" />
                        ) : null}
                        {sourceLabel}
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {a.durationMinutes} phút
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-ink-secondary">
                      {a.maxAttempts === 0 ? "Không giới hạn" : `${remaining}/${a.maxAttempts}`}
                    </td>
                    <td className="px-4 py-3.5">
                      {inProgress ? (
                        <span className="rounded bg-status-warn-tint px-2 py-0.5 text-xs font-medium text-status-warn">
                          Đang làm dở
                        </span>
                      ) : now < openAt ? (
                        <span className="rounded bg-paper-stone px-2 py-0.5 text-xs font-medium text-ink-secondary">
                          Sắp mở
                        </span>
                      ) : now > closeAt ? (
                        <span className="rounded bg-paper-stone px-2 py-0.5 text-xs font-medium text-ink-secondary">
                          Đã đóng
                        </span>
                      ) : (
                        <span className="rounded bg-status-save-tint px-2 py-0.5 text-xs font-medium text-status-save">
                          Đang mở
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {submittedAttempts.length === 1 ? (
                          <Link href={`/student/results/${submittedAttempts[0].id}`}>
                            <Button size="sm" variant="secondary">
                              <Eye className="h-3.5 w-3.5" />
                              Xem kết quả
                            </Button>
                          </Link>
                        ) : submittedAttempts.length >= 2 ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setHistoryAssignment(a)}
                          >
                            <History className="h-3.5 w-3.5" />
                            Lịch sử ({submittedAttempts.length} lượt)
                          </Button>
                        ) : null}
                        {canStart ? (
                          <Button
                            size="sm"
                            disabled={startingId === a.id}
                            onClick={() => handleExamButtonClick(a)}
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
      </>
    );
  };

  const historySubmitted = historyAssignment
    ? historyAssignment.attempts.filter((at) => at.status !== "IN_PROGRESS")
    : [];
  const historyMaxPoints = historyAssignment?.revision?.totalPoints ?? 0;
  const historyBestScore =
    historySubmitted.length > 0
      ? Math.max(...historySubmitted.map((at) => at.totalScore ?? 0))
      : 0;

  return (
    <div className="space-y-8">
      {userRole === "TEACHER" || userRole === "ADMIN" ? (
        <div className="rounded border border-accent-teal/25 bg-accent-teal-tint/60 px-4 py-3 text-xs leading-relaxed text-ink-secondary">
          Bạn đang ở <strong className="text-ink-primary">Màn hình Học sinh cá nhân</strong> (dùng để
          tham gia lớp của giảng viên khác hoặc làm bài qua link). Để kiểm tra đề của chính mình mà
          không ảnh hưởng thống kê lớp, hãy dùng nút{" "}
          <strong className="text-accent-teal">Thi thử</strong> trong lớp học hoặc sổ chấm bài.
        </div>
      ) : null}

      {/* Thanh tham gia lớp bằng mã */}
      <section className="editorial-accent-top rounded border border-paper-rule bg-paper-sheet p-5">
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
                joinMessage.type === "ok" ? "text-status-save" : "text-accent-red"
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
            <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
              Lớp học đã tham gia
            </h1>
            {classes.length === 0 ? (
              <EmptyState
                title="Bạn chưa tham gia lớp học nào"
                description="Nhập mã lớp do giảng viên cung cấp ở thanh phía trên hoặc mở trực tiếp link mời lớp."
                illustrationSrc="/brand/empty-classes.webp"
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="rounded border border-paper-rule border-t-2 border-t-accent-teal bg-paper-sheet p-5 transition-colors duration-150 hover:border-paper-strong"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <BookOpen className="h-4 w-4 shrink-0 text-accent-teal" strokeWidth={1.75} />
                      <code className="font-mono-num text-xs text-ink-secondary">{cls.joinCode}</code>
                    </div>
                    <h2 className="mt-3 font-editorial text-lg font-semibold text-ink-primary">
                      {cls.name}
                    </h2>
                    <p className="mt-1 text-xs text-ink-secondary">Giảng viên: {cls.teacherName}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-ink-primary">
              Bài thi được giao
            </h2>
            {assignments.length === 0 ? (
              <EmptyState
                title="Chưa có bài thi nào"
                description="Khi giảng viên giao bài kiểm tra cho lớp bạn tham gia, danh sách sẽ hiển thị tại đây."
                illustrationSrc="/brand/empty-exams.webp"
              />
            ) : (
              renderAssignmentList(assignments, false)
            )}
          </section>

          {linkAssignments.length > 0 ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                  Bài thi qua link đã tham gia ({linkAssignments.length})
                </h2>
                <span className="text-xs text-ink-secondary">
                  Các bài thi bạn đã mở trực tiếp từ liên kết chia sẻ
                </span>
              </div>
              {renderAssignmentList(linkAssignments, true)}
            </section>
          ) : null}
        </>
      )}

      <Modal
        open={Boolean(previewAssignment)}
        onClose={() => {
          if (startingId) return;
          setPreviewAssignment(null);
        }}
        title="Thông tin bài thi"
        footer={
          previewAssignment ? (
            <>
              <Button
                variant="secondary"
                disabled={Boolean(startingId)}
                onClick={() => setPreviewAssignment(null)}
              >
                Để sau
              </Button>
              <Button
                disabled={Boolean(startingId)}
                onClick={() => void handleStartExam(previewAssignment.id)}
              >
                {startingId === previewAssignment.id
                  ? "Đang vào phòng thi..."
                  : "Bắt đầu làm bài ngay"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          ) : undefined
        }
      >
        {previewAssignment ? (
          <div className="space-y-4">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-ink-primary">
                {previewAssignment.title}
              </h3>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {previewAssignment.class ? "Lớp: " : "Nguồn: "}
                <strong className="text-ink-primary">
                  {previewAssignment.class?.name ?? "Link thi trực tiếp"}
                </strong>
              </p>
            </div>
            <div className="grid grid-cols-3 divide-x divide-paper-rule rounded border border-paper-rule bg-paper-canvas py-2.5 text-center">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Thời lượng
                </p>
                <p className="font-mono-num mt-0.5 flex items-center justify-center gap-1 text-sm font-semibold text-ink-primary">
                  <Clock className="h-3.5 w-3.5 text-accent-teal" />
                  {previewAssignment.durationMinutes}p
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Số câu
                </p>
                <p className="font-mono-num mt-0.5 flex items-center justify-center gap-1 text-sm font-semibold text-ink-primary">
                  <FileText className="h-3.5 w-3.5 text-accent-teal" />
                  {previewAssignment.revision?._count.questions ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Số lượt
                </p>
                <p className="font-mono-num mt-0.5 text-sm font-semibold text-ink-primary">
                  {previewAssignment.maxAttempts === 0
                    ? "Không giới hạn"
                    : `${Math.max(0, previewAssignment.maxAttempts - previewAssignment.attempts.length)}/${previewAssignment.maxAttempts}`}
                </p>
              </div>
            </div>
            <p className="text-xs text-ink-secondary">
              Đồng hồ đếm ngược sẽ bắt đầu tính ngay khi bạn bấm &ldquo;Bắt đầu làm bài ngay&rdquo;.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(historyAssignment)}
        onClose={() => setHistoryAssignment(null)}
        title={
          historyAssignment
            ? `Lịch sử làm bài — ${historyAssignment.title}`
            : "Lịch sử làm bài"
        }
        footer={
          <Button variant="secondary" onClick={() => setHistoryAssignment(null)}>
            Đóng
          </Button>
        }
      >
        {historyAssignment ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 divide-x divide-paper-rule rounded border border-paper-rule bg-paper-canvas py-2.5 text-center">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Số lượt đã nộp
                </p>
                <p className="font-mono-num mt-0.5 text-sm font-semibold text-ink-primary">
                  {historySubmitted.length} lượt
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Điểm cao nhất
                </p>
                <p className="font-mono-num mt-0.5 text-sm font-semibold text-accent-teal">
                  {historyBestScore.toFixed(2)} / {historyMaxPoints.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {historySubmitted.map((at) => (
                <div
                  key={at.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-paper-rule bg-paper-sheet p-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num rounded bg-paper-stone px-2 py-0.5 text-xs font-semibold text-ink-primary">
                        Lần #{at.attemptNumber}
                      </span>
                      <span className="font-mono-num text-sm font-bold text-accent-teal">
                        {(at.totalScore ?? 0).toFixed(2)} / {historyMaxPoints.toFixed(2)}đ
                      </span>
                    </div>
                    <p className="font-mono-num text-xs text-ink-secondary">
                      Thời gian: {formatAttemptDuration(at.durationSeconds ?? null)}
                      {at.submittedAt
                        ? ` · ${new Date(at.submittedAt).toLocaleString("vi-VN")}`
                        : ""}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setHistoryAssignment(null);
                      router.push(`/student/results/${at.id}`);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Xem chi tiết
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
