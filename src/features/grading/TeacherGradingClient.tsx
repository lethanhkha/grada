"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  PenLine,
  Play,
  Search,
  Users,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { FAST_TRANSITION, PAPER_TRANSITION, SHEET_TRANSITION, TAB_SPRING } from "@/lib/motion";

type StudentAttemptDetail = {
  id: string;
  attemptNumber: number;
  totalScore: number;
  autoScore: number;
  manualScore: number | null;
  status: string;
  durationSeconds: number | null;
  submittedAt: string | null;
};

type StudentSummary = {
  studentId: string;
  name: string;
  email: string;
  isGuest: boolean;
  attemptCount: number;
  bestScore: number;
  latestScore: number;
  averageScore: number;
  avgDurationSeconds: number | null;
  latestSubmittedAt: string | null;
  attempts: StudentAttemptDetail[];
};

type QuestionAnalyticsItem = {
  questionId: string;
  orderIndex: number;
  type: string;
  points: number;
  contentPreview: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  correctRate: number;
};

type StatsPayload = {
  assignmentTitle: string;
  submittedCount: number;
  uniqueSubmittedCount?: number;
  totalAttempts?: number;
  totalStudents: number;
  maxPoints?: number;
  passRate?: number;
  average: number;
  highest: number;
  lowest: number;
  distribution: Array<{ label: string; count: number }>;
  missingStudents: Array<{ id: string; name: string; email: string }>;
  studentSummaries?: StudentSummary[];
  questionAnalytics?: QuestionAnalyticsItem[];
};

type SubmissionsPayload = {
  id: string;
  title: string;
  class?: { id: string; name: string } | null;
  revision: {
    questions: Array<{
      id: string;
      type: string;
      contentHtml: string;
      points: number;
    }>;
  };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    status: string;
    autoScore: number | null;
    manualScore: number | null;
    totalScore: number | null;
    student: { id: string; name: string; email: string };
    answers: Array<{ revisionQuestionId: string; essayText: string | null }>;
    grades: Array<{
      revisionQuestionId: string;
      score: number;
      feedback: string | null;
    }>;
  }>;
};

function formatDurationShort(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}p${String(s).padStart(2, "0")}s`;
}

export function TeacherGradingClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [stats, setStats] = React.useState<StatsPayload | null>(null);
  const [previewing, setPreviewing] = React.useState(false);
  const previewRef = React.useRef(false);
  const [subs, setSubs] = React.useState<SubmissionsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"grade" | "stats">("stats");
  const initializedTabRef = React.useRef(false);
  const [attemptIdx, setAttemptIdx] = React.useState(0);

  const [scoreInput, setScoreInput] = React.useState("");
  const [feedbackInput, setFeedbackInput] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [saveMsg, setSaveMsg] = React.useState<string | null>(null);

  // Bộ lọc & mở rộng thống kê từng sinh viên / câu hỏi
  const [studentQuery, setStudentQuery] = React.useState("");
  const [studentFilter, setStudentFilter] = React.useState<
    "all" | "submitted" | "missing" | "below50"
  >("all");
  const [studentSort, setStudentSort] = React.useState<"best" | "lowest" | "attempts">("best");
  const [expandedStudentId, setExpandedStudentId] = React.useState<string | null>(null);
  const [questionSort, setQuestionSort] = React.useState<"hardest" | "order">("hardest");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stRes, subRes] = await Promise.all([
        fetch(`/api/v1/assignments/${id}/statistics`),
        fetch(`/api/v1/assignments/${id}/submissions`),
      ]);
      const stData = await stRes.json();
      const subData = await subRes.json();
      if (!stRes.ok || !subRes.ok) {
        setError(stData?.error?.message || subData?.error?.message || "Không tải được dữ liệu.");
        return;
      }
      setStats(stData.statistics);
      setSubs(subData.assignment);
      if (!initializedTabRef.current) {
        initializedTabRef.current = true;
        const hasEssay = (subData.assignment?.revision?.questions ?? []).some(
          (q: { type: string }) => q.type === "ESSAY"
        );
        setTab(hasEssay ? "grade" : "stats");
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  const essayQuestions = React.useMemo(
    () => subs?.revision.questions.filter((q) => q.type === "ESSAY") ?? [],
    [subs]
  );

  const activeAttempt = subs?.attempts[attemptIdx] ?? null;
  const activeEssayQ = essayQuestions[0] ?? null;

  React.useEffect(() => {
    if (!activeAttempt || !activeEssayQ) return;
    const gr = activeAttempt.grades.find((g) => g.revisionQuestionId === activeEssayQ.id);
    setScoreInput(gr ? String(gr.score) : "");
    setFeedbackInput(gr?.feedback ?? "");
    setSaveMsg(null);
  }, [activeAttempt, activeEssayQ]);

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAttempt || !activeEssayQ) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch(
        `/api/v1/attempts/${activeAttempt.id}/grades/${activeEssayQ.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: Number(scoreInput) || 0,
            feedback: feedbackInput,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSaveMsg(data?.error?.message || "Lỗi lưu điểm.");
        return;
      }
      setSaveMsg("Đã lưu điểm bút đỏ.");
      await load();
      if (subs && attemptIdx < subs.attempts.length - 1) {
        setAttemptIdx((prev) => prev + 1);
      }
    } catch {
      setSaveMsg("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !stats || !subs) {
    return <ErrorState message={error || "Không có dữ liệu."} onRetry={load} />;
  }

  const maxPoints = stats.maxPoints ?? 10;
  const uniqueSubmitted = stats.uniqueSubmittedCount ?? stats.submittedCount;
  const totalAttempts = stats.totalAttempts ?? subs.attempts.length;
  const studentSummaries = stats.studentSummaries ?? [];
  const questionAnalytics = stats.questionAnalytics ?? [];

  const qLower = studentQuery.trim().toLowerCase();
  const filteredSubmitted = studentSummaries
    .filter((s) => {
      if (qLower && !s.name.toLowerCase().includes(qLower) && !s.email.toLowerCase().includes(qLower)) {
        return false;
      }
      if (studentFilter === "below50") {
        return s.bestScore < maxPoints * 0.5;
      }
      return studentFilter !== "missing";
    })
    .sort((a, b) => {
      if (studentSort === "lowest") return a.bestScore - b.bestScore;
      if (studentSort === "attempts") return b.attemptCount - a.attemptCount;
      return b.bestScore - a.bestScore;
    });

  const filteredMissing =
    studentFilter === "all" || studentFilter === "missing"
      ? stats.missingStudents.filter(
          (s) =>
            !qLower ||
            s.name.toLowerCase().includes(qLower) ||
            s.email.toLowerCase().includes(qLower)
        )
      : [];

  const sortedQuestions = [...questionAnalytics].sort((a, b) =>
    questionSort === "hardest" ? a.correctRate - b.correctRate : a.orderIndex - b.orderIndex
  );

  const handleStartPreview = async () => {
    if (previewRef.current) return;
    previewRef.current = true;
    setPreviewing(true);
    let navigating = false;
    try {
      const res = await fetch(`/api/v1/assignments/${id}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.attempt?.id) {
        navigating = true;
        router.push(`/student/exam/${data.attempt.id}`);
      }
    } finally {
      if (!navigating) {
        previewRef.current = false;
        setPreviewing(false);
      }
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-paper-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={subs?.class ? `/teacher/classes/${subs.class.id}` : "/teacher/grading"}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:text-accent-teal"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {subs?.class ? `Quay lại lớp ${subs.class.name}` : "Quay lại danh sách chấm bài"}
          </Link>
          <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
            {stats.assignmentTitle}
          </h1>
          <div className="mt-2 flex gap-4 text-sm">
            <button
              type="button"
              onClick={() => setTab("stats")}
              className={`relative pb-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                tab === "stats"
                  ? "text-accent-teal"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Thống kê & Kết quả
              {tab === "stats" ? (
                <m.span
                  layoutId="grading-tab-indicator"
                  transition={TAB_SPRING}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                />
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setTab("grade")}
              className={`relative pb-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                tab === "grade"
                  ? "text-accent-red"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Chấm bài tự luận
              {tab === "grade" ? (
                <m.span
                  layoutId="grading-tab-indicator"
                  transition={TAB_SPRING}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-red"
                />
              ) : null}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={previewing}
            onClick={() => void handleStartPreview()}
          >
            <Play className="h-3.5 w-3.5" />
            {previewing ? "Đang mở..." : "Thi thử"}
          </Button>
          <a href={`/api/v1/assignments/${id}/export.csv`}>
            <Button variant="secondary" size="sm">
              <Download className="h-4 w-4" />
              Xuất CSV
            </Button>
          </a>
        </div>
      </div>

      {/* 4 chỉ số thống kê */}
      <div className="grid grid-cols-2 divide-y divide-paper-rule rounded border border-paper-rule bg-paper-sheet sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
            Điểm trung bình
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-ink-primary">
            {stats.average.toFixed(2)}{" "}
            <span className="text-sm font-normal text-ink-secondary">/ {maxPoints}</span>
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
            Cao / Thấp nhất
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-ink-primary">
            {stats.highest.toFixed(2)}{" "}
            <span className="text-sm font-normal text-ink-secondary">/ {stats.lowest.toFixed(2)}</span>
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
            Thí sinh đã nộp
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-accent-teal">
            {stats.totalStudents > 0
              ? `${uniqueSubmitted}/${stats.totalStudents}`
              : uniqueSubmitted}
          </p>
          <p className="font-mono-num text-[11px] text-ink-secondary">{totalAttempts} lượt làm bài</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
            Tỉ lệ đạt (≥ 50%)
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-status-save">
            {stats.passRate ?? 0}%
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "stats" ? (
          <m.div
            key="tab-stats"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAPER_TRANSITION}
            className="space-y-8"
          >
            {/* 1. Phân bố điểm & Sinh viên chưa nộp */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded border border-paper-rule bg-paper-sheet p-5">
                <h2 className="mb-4 font-editorial text-lg font-semibold text-ink-primary">
                  Phân bố điểm các lượt làm
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.distribution}>
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "var(--ink-secondary)", fontSize: 12 }}
                        axisLine={{ stroke: "var(--paper-rule)" }}
                        tickLine={{ stroke: "var(--paper-rule)" }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--ink-secondary)", fontSize: 12 }}
                        axisLine={{ stroke: "var(--paper-rule)" }}
                        tickLine={{ stroke: "var(--paper-rule)" }}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--paper-stone)", opacity: 0.6 }}
                        contentStyle={{
                          backgroundColor: "var(--paper-sheet)",
                          borderColor: "var(--paper-rule)",
                          color: "var(--ink-primary)",
                          borderRadius: 4,
                        }}
                        labelStyle={{ color: "var(--ink-secondary)", fontSize: 12 }}
                      />
                      <Bar dataKey="count" fill="var(--accent-teal)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded border border-paper-rule bg-paper-sheet p-5">
                <h2 className="mb-4 font-editorial text-lg font-semibold text-ink-primary">
                  Sinh viên trong lớp chưa nộp ({stats.missingStudents.length})
                </h2>
                {stats.totalStudents === 0 ? (
                  <p className="text-sm text-ink-secondary">
                    Bài thi này được mở qua link công khai (không gắn danh sách lớp cố định).
                  </p>
                ) : stats.missingStudents.length === 0 ? (
                  <p className="text-sm text-status-save">Tất cả sinh viên trong lớp đã nộp bài.</p>
                ) : (
                  <ul className="max-h-64 divide-y divide-paper-rule overflow-y-auto text-sm">
                    {stats.missingStudents.map((s) => (
                      <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                        <span className="font-medium text-ink-primary">{s.name}</span>
                        <span className="text-xs text-ink-secondary">{s.email}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* 2. Kết quả chi tiết theo từng sinh viên & từng lượt làm */}
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-accent-teal" />
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Chi tiết theo từng sinh viên ({uniqueSubmitted})
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-56 sm:flex-none">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Tìm tên hoặc email..."
                      className="h-9 w-full rounded border border-paper-rule bg-paper-sheet pl-8 pr-3 text-xs text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
                    />
                  </div>
                  <select
                    value={studentFilter}
                    onChange={(e) =>
                      setStudentFilter(e.target.value as "all" | "submitted" | "missing" | "below50")
                    }
                    className="h-9 rounded border border-paper-rule bg-paper-sheet px-2.5 text-xs text-ink-primary"
                  >
                    <option value="all">Tất cả</option>
                    <option value="submitted">Đã nộp ({uniqueSubmitted})</option>
                    <option value="below50">Dưới 50% điểm</option>
                    {stats.totalStudents > 0 ? (
                      <option value="missing">Chưa nộp ({stats.missingStudents.length})</option>
                    ) : null}
                  </select>
                  <select
                    value={studentSort}
                    onChange={(e) =>
                      setStudentSort(e.target.value as "best" | "lowest" | "attempts")
                    }
                    className="h-9 rounded border border-paper-rule bg-paper-sheet px-2.5 text-xs text-ink-primary"
                  >
                    <option value="best">Điểm cao nhất</option>
                    <option value="lowest">Điểm thấp nhất</option>
                    <option value="attempts">Nhiều lượt nhất</option>
                  </select>
                </div>
              </div>

              {filteredSubmitted.length === 0 && filteredMissing.length === 0 ? (
                <div className="rounded border border-paper-rule bg-paper-sheet p-6 text-center text-sm text-ink-secondary">
                  Không có dữ liệu sinh viên phù hợp bộ lọc.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSubmitted.map((s) => {
                    const expanded = expandedStudentId === s.studentId;
                    return (
                      <div
                        key={s.studentId}
                        className="overflow-hidden rounded border border-paper-rule bg-paper-sheet"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStudentId(expanded ? null : s.studentId)
                          }
                          className="flex w-full flex-col gap-2 p-4 text-left transition-colors hover:bg-paper-canvas/70 cursor-pointer sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-ink-primary">{s.name}</span>
                              {s.isGuest ? (
                                <span className="rounded bg-paper-stone px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                                  Khách
                                </span>
                              ) : null}
                            </div>
                            {!s.isGuest ? (
                              <p className="truncate text-xs text-ink-secondary">{s.email}</p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                            <span className="font-mono-num text-ink-secondary">
                              {s.attemptCount} lượt
                            </span>
                            <span className="font-mono-num text-ink-secondary">
                              Cao nhất:{" "}
                              <strong className="text-accent-teal">
                                {s.bestScore.toFixed(2)}đ
                              </strong>
                            </span>
                            <span className="font-mono-num text-ink-secondary">
                              Gần nhất: {s.latestScore.toFixed(2)}đ
                            </span>
                            <span className="font-mono-num hidden text-ink-secondary sm:inline">
                              TB: {s.averageScore.toFixed(2)}đ
                            </span>
                            <span className="font-mono-num inline-flex items-center gap-1 text-ink-secondary">
                              <Clock className="h-3.5 w-3.5" />
                              {formatDurationShort(s.avgDurationSeconds)}
                            </span>
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 text-accent-teal" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-ink-secondary" />
                            )}
                          </div>
                        </button>

                        {expanded ? (
                          <div className="border-t border-paper-rule bg-paper-canvas px-4 py-3 space-y-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                              Chi tiết các lần làm bài ({s.attempts.length})
                            </p>
                            <div className="space-y-2">
                              {s.attempts.map((at) => (
                                <div
                                  key={at.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-paper-rule bg-paper-sheet px-3 py-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span className="font-mono-num font-semibold text-ink-primary">
                                      Lần #{at.attemptNumber}
                                    </span>
                                    <span className="font-mono-num font-bold text-accent-teal">
                                      {at.totalScore.toFixed(2)} / {maxPoints.toFixed(2)}đ
                                    </span>
                                    <span className="font-mono-num text-ink-secondary">
                                      {formatDurationShort(at.durationSeconds)}
                                    </span>
                                    <span className="text-ink-secondary">
                                      {at.submittedAt
                                        ? new Date(at.submittedAt).toLocaleString("vi-VN")
                                        : "—"}
                                    </span>
                                  </div>
                                  <Link
                                    href={`/student/results/${at.id}`}
                                    className="inline-flex items-center gap-1 font-medium text-accent-teal hover:underline"
                                  >
                                    Xem bài làm
                                    <ExternalLink className="h-3 w-3" />
                                  </Link>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}

                  {filteredMissing.map((mStudent) => (
                    <div
                      key={mStudent.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-paper-rule bg-paper-canvas/60 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink-primary">{mStudent.name}</p>
                        <p className="text-xs text-ink-secondary">{mStudent.email}</p>
                      </div>
                      <span className="rounded bg-accent-red-tint px-2 py-0.5 text-xs font-medium text-accent-red">
                        Chưa nộp bài
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Phân tích theo từng câu hỏi */}
            {sortedQuestions.length > 0 ? (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Phân tích theo câu hỏi ({sortedQuestions.length} câu trắc nghiệm)
                  </h2>
                  <div className="inline-flex rounded border border-paper-rule bg-paper-stone p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setQuestionSort("hardest")}
                      className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                        questionSort === "hardest"
                          ? "bg-paper-sheet text-accent-teal"
                          : "text-ink-secondary"
                      }`}
                    >
                      Sai nhiều nhất
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionSort("order")}
                      className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                        questionSort === "order"
                          ? "bg-paper-sheet text-accent-teal"
                          : "text-ink-secondary"
                      }`}
                    >
                      Thứ tự đề
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {sortedQuestions.map((q) => {
                    const barColor =
                      q.correctRate >= 70
                        ? "bg-status-save"
                        : q.correctRate >= 40
                          ? "bg-status-warn"
                          : "bg-accent-red";
                    return (
                      <div
                        key={q.questionId}
                        className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-num text-xs font-semibold text-accent-teal">
                            Câu {q.orderIndex + 1} ({q.points}đ)
                          </span>
                          <div className="font-mono-num flex flex-wrap items-center gap-3 text-xs">
                            <span className="text-status-save">Đúng: {q.correctCount}</span>
                            <span className="text-accent-red">Sai: {q.incorrectCount}</span>
                            <span className="text-ink-secondary">Trống: {q.unansweredCount}</span>
                            <span className="font-bold text-ink-primary">{q.correctRate}% đúng</span>
                          </div>
                        </div>
                        <p className="text-sm text-ink-primary">{q.contentPreview}</p>
                        <div className="h-1.5 w-full overflow-hidden rounded bg-paper-stone">
                          <div
                            className={`h-full ${barColor} transition-[width] duration-300`}
                            style={{ width: `${q.correctRate}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </m.div>
        ) : subs.attempts.length === 0 ? (
          <EmptyState
            title="Chưa có bài nộp nào"
            description="Khi học sinh hoàn thành bài làm, bài nộp sẽ xuất hiện tại đây."
          />
        ) : !activeEssayQ ? (
          <EmptyState
            title="Đề thi chỉ gồm câu trắc nghiệm"
            description="Hệ thống đã chấm điểm tự động toàn bộ bài làm. Bạn có thể xem tab Thống kê hoặc Xuất CSV."
          />
        ) : (
          <m.div
            key="tab-grade"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAPER_TRANSITION}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-ink-secondary">Bài làm của:</span>
                <select
                  value={attemptIdx}
                  onChange={(e) => setAttemptIdx(Number(e.target.value))}
                  className="h-9 rounded border border-paper-rule bg-paper-sheet px-3 text-sm font-medium text-ink-primary"
                >
                  {subs.attempts.map((a, idx) => (
                    <option key={a.id} value={idx}>
                      {a.student.name} — Lần {a.attemptNumber} ({a.totalScore ?? 0}đ)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {activeAttempt ? (
                <m.div
                  key={activeAttempt.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={SHEET_TRANSITION}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  {/* Cột trái: Tờ giấy thi có lề dọc đỏ nhạt */}
                  <div className="lg:col-span-7 rounded border border-paper-rule bg-paper-sheet p-6">
                    <div className="paper-margin-line pl-5 space-y-4">
                      <div className="border-b border-paper-rule pb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                          Đề bài tự luận ({activeEssayQ.points} điểm)
                        </span>
                        <MathContent html={activeEssayQ.contentHtml} className="mt-2 text-sm" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                          Bài làm của {activeAttempt.student.name}
                        </span>
                        <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-primary">
                          {activeAttempt.answers.find(
                            (a) => a.revisionQuestionId === activeEssayQ.id
                          )?.essayText || "(Học sinh bỏ trống câu này)"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cột phải: Khung chấm bút đỏ */}
                  <form
                    onSubmit={handleSaveGrade}
                    className="lg:col-span-5 lg:sticky lg:top-6 lg:self-start rounded border border-accent-red/50 bg-paper-sheet p-6 space-y-4"
                  >
                    <div className="flex items-center gap-2 text-accent-red">
                      <PenLine className="h-4 w-4" />
                      <h2 className="font-editorial text-lg font-semibold">Chấm bút đỏ</h2>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink-primary">
                        Điểm (tối đa {activeEssayQ.points})
                      </label>
                      <div className="flex items-baseline gap-2">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          max={activeEssayQ.points}
                          value={scoreInput}
                          onChange={(e) => setScoreInput(e.target.value)}
                          required
                          className="font-mono-num h-12 w-32 rounded border border-accent-red/50 bg-accent-red-tint px-3 text-xl font-bold text-accent-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-red"
                        />
                        <span className="font-mono-num text-sm text-ink-secondary">
                          / {activeEssayQ.points.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink-primary">
                        Lời phê của giảng viên
                      </label>
                      <textarea
                        rows={4}
                        value={feedbackInput}
                        onChange={(e) => setFeedbackInput(e.target.value)}
                        placeholder="Ghi nhận xét chi tiết cho bài làm..."
                        className="w-full rounded border border-paper-rule bg-accent-red-tint/60 p-3 text-sm text-accent-red placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-red"
                      />
                    </div>

                    <AnimatePresence>
                      {saveMsg ? (
                        <m.p
                          key={saveMsg}
                          initial={{ opacity: 0, scale: 0.94 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={FAST_TRANSITION}
                          className="text-xs font-medium text-status-save"
                        >
                          {saveMsg}
                        </m.p>
                      ) : null}
                    </AnimatePresence>

                    <Button type="submit" disabled={saving} className="w-full">
                      {saving ? "Đang lưu..." : "Lưu điểm & Chuyển bài tiếp theo"}
                    </Button>
                  </form>
                </m.div>
              ) : null}
            </AnimatePresence>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
