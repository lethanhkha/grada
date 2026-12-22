"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ListChecks,
  PenLine,
  RotateCcw,
  User,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type QuestionOutcome = "correct" | "incorrect" | "unanswered" | "pending_manual" | "hidden";
type ResultFilter = "all" | "correct" | "incorrect" | "unanswered" | "pending_manual";

type SiblingAttemptItem = {
  id: string;
  attemptNumber: number;
  totalScore: number;
  submittedAt: string | null;
  status: string;
};

type ResultPayload = {
  attemptId: string;
  assignmentId?: string;
  isPreview?: boolean;
  attemptNumber?: number;
  siblingAttempts?: SiblingAttemptItem[];
  assignmentTitle: string;
  className: string;
  studentName: string;
  isGuest?: boolean;
  status: string;
  startedAt?: string;
  submittedAt?: string | null;
  durationSeconds?: number | null;
  shareCode?: string | null;
  canRetry?: boolean;
  autoScore: number;
  manualScore: number | null;
  totalScore: number;
  maxPoints: number;
  canViewCorrectAnswers: boolean;
  summary: {
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    pendingManualCount: number;
  };
  questions: Array<{
    id: string;
    type: string;
    contentHtml: string;
    points: number;
    earnedPoints: number | null;
    outcome: QuestionOutcome;
    selectedChoiceIds: string[];
    essayText: string | null;
    manualScore: number | null;
    feedback: string | null;
    explanation: string | null;
    choices: Array<{ id: string; content: string; isCorrect?: boolean }>;
  }>;
};

function formatDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return "—";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} giây`;
  return `${m} phút ${String(s).padStart(2, "0")} giây`;
}

function questionTypeLabel(type: string): string {
  switch (type) {
    case "MULTIPLE_CHOICE":
      return "Nhiều đáp án";
    case "TRUE_FALSE":
      return "Đúng / Sai";
    case "ESSAY":
      return "Tự luận";
    default:
      return "1 đáp án";
  }
}

function outcomeBadge(outcome: QuestionOutcome): { label: string; cls: string } | null {
  switch (outcome) {
    case "correct":
      return {
        label: "Đúng",
        cls: "border-status-save/30 bg-status-save-tint text-status-save",
      };
    case "incorrect":
      return {
        label: "Sai",
        cls: "border-accent-red/30 bg-accent-red-tint text-accent-red",
      };
    case "pending_manual":
      return {
        label: "Chờ chấm",
        cls: "border-status-warn/30 bg-status-warn-tint text-status-warn",
      };
    case "unanswered":
      return {
        label: "Chưa trả lời",
        cls: "border-paper-rule bg-paper-stone text-ink-secondary",
      };
    default:
      return null;
  }
}

export function StudentResultClient() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [result, setResult] = React.useState<ResultPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showAnswers, setShowAnswers] = React.useState(false);
  const [filter, setFilter] = React.useState<ResultFilter>("all");
  const [mobileOmrOpen, setMobileOmrOpen] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);
  const [retryError, setRetryError] = React.useState<string | null>(null);
  const [retryConfirmOpen, setRetryConfirmOpen] = React.useState(false);
  const retryingRef = React.useRef(false);

  React.useEffect(() => {
    if (result?.canRetry && result.shareCode) {
      router.prefetch(`/exam/${result.shareCode}`);
    }
  }, [result?.canRetry, result?.shareCode, router]);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/attempts/${attemptId}/result`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được kết quả.");
        return;
      }
      setResult(data.result);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !result) {
    return <ErrorState message={error || "Không tìm thấy kết quả."} onRetry={load} />;
  }

  const handleRetryClick = () => {
    if (retryingRef.current) return;
    setRetryError(null);
    if (result.shareCode) {
      router.push(`/exam/${result.shareCode}`);
      return;
    }
    if (result.assignmentId) {
      setRetryConfirmOpen(true);
    }
  };

  const handleConfirmClassRetry = async () => {
    if (retryingRef.current || !result.assignmentId) return;
    retryingRef.current = true;
    setRetrying(true);
    setRetryError(null);
    let navigating = false;
    try {
      const res = await fetch(`/api/v1/assignments/${result.assignmentId}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: Boolean(result.isPreview) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRetryError(data?.error?.message || "Không thể bắt đầu lượt làm bài mới.");
        return;
      }
      const nextAttemptId = data?.attempt?.id ?? data?.attemptId;
      if (nextAttemptId) {
        navigating = true;
        router.push(`/student/exam/${nextAttemptId}`);
      } else {
        setRetryError("Không nhận được mã lượt làm bài mới.");
      }
    } catch {
      setRetryError("Lỗi kết nối máy chủ khi tạo lượt làm mới.");
    } finally {
      if (!navigating) {
        retryingRef.current = false;
        setRetrying(false);
      }
    }
  };

  const scorePct =
    result.maxPoints > 0 ? Math.round((result.totalScore / result.maxPoints) * 100) : 0;

  const indexedQuestions = result.questions.map((q, idx) => ({ ...q, displayIndex: idx }));
  const filteredQuestions =
    filter === "all"
      ? indexedQuestions
      : indexedQuestions.filter((q) => q.outcome === filter);

  const jumpToQuestion = (displayIndex: number) => {
    setMobileOmrOpen(false);
    const targetQ = result.questions[displayIndex];
    if (filter !== "all" && targetQ && targetQ.outcome !== filter) {
      setFilter("all");
      setTimeout(() => {
        document
          .getElementById(`result-q-${displayIndex}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return;
    }
    document
      .getElementById(`result-q-${displayIndex}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const omrPanel = (
    <div className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-ink-primary">
        <span>Bảng đáp án bài làm</span>
        <span className="font-mono-num text-accent-teal">
          {result.summary.totalQuestions} câu
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-ink-secondary">
        {result.canViewCorrectAnswers ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[2px] bg-status-save" /> Đúng (
              {result.summary.correctCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[2px] bg-accent-red" /> Sai (
              {result.summary.incorrectCount})
            </span>
          </>
        ) : (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] bg-accent-teal" /> Đã chọn
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-paper-stone" /> Chưa làm (
          {result.summary.unansweredCount})
        </span>
        {result.summary.pendingManualCount > 0 ? (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] border border-status-warn bg-status-warn-tint" /> Chờ
            chấm ({result.summary.pendingManualCount})
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {result.questions.map((q, idx) => {
          let cls = "bg-paper-stone text-ink-secondary border border-transparent";
          if (q.outcome === "correct") {
            cls = "bg-status-save text-on-accent border border-status-save";
          } else if (q.outcome === "incorrect") {
            cls = "bg-accent-red text-on-accent border border-accent-red";
          } else if (q.outcome === "pending_manual") {
            cls = "bg-status-warn-tint text-status-warn border border-status-warn";
          } else if (q.outcome === "hidden") {
            cls = "bg-accent-teal text-on-accent border border-accent-teal";
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => jumpToQuestion(idx)}
              className={`font-mono-num h-9 rounded text-xs font-semibold transition-transform duration-150 hover:opacity-90 active:scale-95 cursor-pointer ${cls}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );

  const filterTabs: Array<{ id: ResultFilter; label: string; count: number }> = [
    { id: "all", label: "Tất cả", count: result.summary.totalQuestions },
    ...(result.canViewCorrectAnswers
      ? [
          {
            id: "correct" as const,
            label: "Làm đúng",
            count: result.summary.correctCount,
          },
          {
            id: "incorrect" as const,
            label: "Làm sai",
            count: result.summary.incorrectCount,
          },
        ]
      : []),
    {
      id: "unanswered",
      label: "Chưa làm",
      count: result.summary.unansweredCount,
    },
    ...(result.summary.pendingManualCount > 0
      ? [
          {
            id: "pending_manual" as const,
            label: "Chờ chấm",
            count: result.summary.pendingManualCount,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 pb-24 lg:pb-12">
      {result.isPreview ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-status-warn/30 bg-status-warn-tint px-4 py-2.5 text-xs text-status-warn">
          <span>
            <strong>Chế độ Thi thử (Giảng viên):</strong> Kết quả này không tính vào thống kê lớp
            hay file CSV.
          </span>
          {result.assignmentId ? (
            <Link
              href={`/teacher/assignments/${result.assignmentId}`}
              className="font-semibold underline hover:opacity-80"
            >
              Quay lại sổ chấm
            </Link>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={
            result.isPreview && result.assignmentId
              ? `/teacher/assignments/${result.assignmentId}`
              : result.isGuest
                ? "/"
                : "/student"
          }
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent-teal"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {result.isPreview
            ? "Quay lại sổ chấm bài"
            : result.isGuest
              ? "Về trang chủ Grada"
              : "Quay lại trang học sinh"}
        </Link>
      </div>

      {/* Header tổng quan */}
      <div className="rounded border border-paper-rule bg-paper-sheet p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
              {result.className}
            </p>
            <h1 className="font-editorial text-xl font-semibold text-ink-primary sm:text-2xl">
              {result.assignmentTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-accent-teal" />
                {result.studentName}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-accent-teal" />
                Thời gian làm: {formatDuration(result.durationSeconds)}
              </span>
              <span>
                Trạng thái:{" "}
                <strong className="font-medium text-ink-primary">
                  {result.status === "GRADED" ? "Đã hoàn tất chấm điểm" : "Đang chờ chấm tự luận"}
                </strong>
              </span>
              {result.attemptNumber ? (
                <span className="font-mono-num rounded bg-paper-stone px-2 py-0.5 text-[11px] font-semibold text-ink-primary">
                  Lần làm #{result.attemptNumber}
                </span>
              ) : null}
            </div>
          </div>

          <div className="w-full border-t border-paper-rule pt-3 sm:w-auto sm:border-t-0 sm:pt-0 sm:text-right">
            <p className="text-xs uppercase tracking-wider text-ink-secondary">Tổng điểm</p>
            <p className="font-mono-num text-3xl font-bold text-accent-teal">
              {result.totalScore.toFixed(2)}{" "}
              <span className="text-base font-normal text-ink-secondary">
                / {result.maxPoints.toFixed(2)}
              </span>
            </p>
            <p className="font-mono-num text-xs text-ink-secondary">Đạt {scorePct}%</p>
          </div>
        </div>

        {(result.siblingAttempts?.length ?? 0) > 1 ? (
          <div className="mt-4 border-t border-paper-rule pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Chuyển nhanh giữa các lần làm ({result.siblingAttempts!.length} lượt)
            </p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible">
              {result.siblingAttempts!.map((sib) => {
                const isCurrent = sib.id === result.attemptId;
                return (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => {
                      if (!isCurrent) router.push(`/student/results/${sib.id}`);
                    }}
                    className={`font-mono-num shrink-0 rounded border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-accent-teal bg-accent-teal text-on-accent"
                        : "border-paper-rule bg-paper-canvas text-ink-primary hover:border-accent-teal hover:text-accent-teal"
                    }`}
                  >
                    Lần {sib.attemptNumber} · {sib.totalScore.toFixed(2)}đ
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-paper-rule pt-4 sm:grid-cols-4">
          {result.canViewCorrectAnswers ? (
            <>
              <div className="rounded border border-status-save/25 bg-status-save-tint/60 px-3 py-2">
                <p className="text-[11px] font-medium text-status-save">Câu đúng</p>
                <p className="font-mono-num mt-0.5 text-lg font-bold text-status-save">
                  {result.summary.correctCount}
                </p>
              </div>
              <div className="rounded border border-accent-red/25 bg-accent-red-tint/60 px-3 py-2">
                <p className="text-[11px] font-medium text-accent-red">Câu sai</p>
                <p className="font-mono-num mt-0.5 text-lg font-bold text-accent-red">
                  {result.summary.incorrectCount}
                </p>
              </div>
            </>
          ) : (
            <div className="rounded border border-accent-teal/25 bg-accent-teal-tint/60 px-3 py-2">
              <p className="text-[11px] font-medium text-accent-teal">Đã trả lời</p>
              <p className="font-mono-num mt-0.5 text-lg font-bold text-accent-teal">
                {result.summary.totalQuestions - result.summary.unansweredCount}
              </p>
            </div>
          )}

          <div className="rounded border border-paper-rule bg-paper-canvas px-3 py-2">
            <p className="text-[11px] font-medium text-ink-secondary">Chưa trả lời</p>
            <p className="font-mono-num mt-0.5 text-lg font-bold text-ink-primary">
              {result.summary.unansweredCount}
            </p>
          </div>

          {result.summary.pendingManualCount > 0 ? (
            <div className="rounded border border-status-warn/25 bg-status-warn-tint/60 px-3 py-2">
              <p className="text-[11px] font-medium text-status-warn">Chờ chấm tự luận</p>
              <p className="font-mono-num mt-0.5 text-lg font-bold text-status-warn">
                {result.summary.pendingManualCount}
              </p>
            </div>
          ) : null}
        </div>

        {/* Hành động chính sau khi nộp bài */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-paper-rule pt-4">
          <Button
            type="button"
            onClick={() => setShowAnswers((v) => !v)}
            className="flex-1 sm:flex-none"
          >
            {showAnswers ? (
              <>
                <EyeOff className="h-4 w-4" />
                {result.canViewCorrectAnswers ? "Ẩn đáp án chi tiết" : "Ẩn bài làm"}
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                {result.canViewCorrectAnswers ? "Xem đáp án chi tiết" : "Xem lại bài làm"}
              </>
            )}
          </Button>

          {result.canRetry && (result.shareCode || result.assignmentId) ? (
            <Button
              type="button"
              variant="secondary"
              disabled={retrying}
              onClick={handleRetryClick}
              className="flex-1 sm:flex-none"
            >
              <RotateCcw className="h-4 w-4" />
              Làm lại bài thi
            </Button>
          ) : null}
        </div>

        {retryError ? (
          <div className="mt-3 rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red">
            {retryError}
          </div>
        ) : null}
      </div>

      {showAnswers ? (
        <>
          {!result.canViewCorrectAnswers ? (
            <div className="rounded border border-paper-rule bg-paper-stone px-4 py-3 text-sm text-ink-secondary">
              Giảng viên đã thiết lập ẩn đáp án chi tiết cho bài thi này (hoặc chỉ hiện sau khi đóng
              hạn nộp). Các phương án bạn đã chọn vẫn được hiển thị bên dưới.
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {/* Thanh lọc câu hỏi phân màu rõ ràng */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible">
                {filterTabs.map((tab) => {
                  const active = filter === tab.id;
                  const tabStyles: Record<
                    ResultFilter,
                    { active: string; inactive: string; countActive: string; countInactive: string }
                  > = {
                    all: {
                      active: "border-accent-teal bg-accent-teal text-on-accent",
                      inactive: "border-paper-strong bg-paper-sheet text-ink-primary hover:bg-paper-stone",
                      countActive: "bg-paper-sheet/20 text-on-accent",
                      countInactive: "bg-paper-stone text-ink-primary",
                    },
                    correct: {
                      active: "border-status-save bg-status-save text-on-accent",
                      inactive:
                        "border-status-save/40 bg-status-save-tint text-status-save hover:bg-status-save/15",
                      countActive: "bg-paper-sheet/20 text-on-accent",
                      countInactive: "bg-status-save/15 text-status-save",
                    },
                    incorrect: {
                      active: "border-accent-red bg-accent-red text-on-accent",
                      inactive:
                        "border-accent-red/40 bg-accent-red-tint text-accent-red hover:bg-accent-red/15",
                      countActive: "bg-paper-sheet/20 text-on-accent",
                      countInactive: "bg-accent-red/15 text-accent-red",
                    },
                    unanswered: {
                      active: "border-ink-secondary bg-ink-secondary text-on-accent",
                      inactive:
                        "border-paper-strong bg-paper-stone text-ink-secondary hover:bg-paper-rule",
                      countActive: "bg-paper-sheet/20 text-on-accent",
                      countInactive: "bg-paper-sheet text-ink-secondary",
                    },
                    pending_manual: {
                      active: "border-status-warn bg-status-warn text-on-accent",
                      inactive:
                        "border-status-warn/40 bg-status-warn-tint text-status-warn hover:bg-status-warn/15",
                      countActive: "bg-paper-sheet/20 text-on-accent",
                      countInactive: "bg-status-warn/15 text-status-warn",
                    },
                  };
                  const st = tabStyles[tab.id];
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active ? st.active : st.inactive
                      }`}
                    >
                      {tab.id === "correct" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : tab.id === "incorrect" ? (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      ) : null}
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono-num rounded px-1.5 py-0.5 text-[11px] leading-none ${
                          active ? st.countActive : st.countInactive
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

          {filteredQuestions.length === 0 ? (
            <div className="rounded border border-paper-rule bg-paper-sheet p-8 text-center text-sm text-ink-secondary">
              Không có câu hỏi nào thuộc bộ lọc này.
            </div>
          ) : (
            filteredQuestions.map((q) => {
              const badge = outcomeBadge(q.outcome);
              return (
                <div
                  key={q.id}
                  id={`result-q-${q.displayIndex}`}
                  className="rounded border border-paper-rule bg-paper-sheet p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-rule pb-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-semibold text-accent-teal">
                        Câu {q.displayIndex + 1}
                      </span>
                      <span className="rounded border border-paper-rule bg-paper-canvas px-2 py-0.5 text-[11px] text-ink-secondary">
                        {questionTypeLabel(q.type)}
                      </span>
                      {badge ? (
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                          {badge.label}
                        </span>
                      ) : null}
                    </div>

                    <span className="font-mono-num text-ink-secondary">
                      {q.earnedPoints !== null
                        ? `${q.earnedPoints.toFixed(2)} / ${q.points.toFixed(2)} điểm`
                        : `${q.points.toFixed(2)} điểm`}
                    </span>
                  </div>

                  <MathContent html={q.contentHtml} className="text-sm leading-relaxed" />

                  {q.type === "ESSAY" ? (
                    <div className="space-y-3">
                      <div className="paper-margin-line rounded border border-paper-rule bg-paper-canvas p-3 text-sm">
                        {q.essayText || "(Chưa trả lời)"}
                      </div>
                      {q.manualScore !== null || q.feedback ? (
                        <div className="rounded border border-accent-red/40 bg-accent-red-tint p-3 text-sm text-accent-red">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <PenLine className="h-3.5 w-3.5" />
                            <span>
                              Điểm tự luận: {q.manualScore ?? 0}/{q.points}
                            </span>
                          </div>
                          {q.feedback ? <p className="mt-1">Lời phê: {q.feedback}</p> : null}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {q.choices.map((c, cIdx) => {
                        const chosen = q.selectedChoiceIds.includes(c.id);
                        const isCorrect = c.isCorrect === true;
                        const letter = String.fromCharCode(65 + cIdx);

                        let rowCls = "border-paper-rule bg-paper-sheet";
                        let letterCls = "border-paper-strong bg-paper-canvas text-ink-secondary";
                        let statusTag: { text: string; cls: string } | null = null;

                        if (result.canViewCorrectAnswers) {
                          if (chosen && isCorrect) {
                            rowCls = "border-status-save bg-status-save-tint";
                            letterCls = "border-status-save bg-status-save text-on-accent";
                            statusTag = { text: "Bạn chọn · Đúng", cls: "text-status-save" };
                          } else if (chosen && !isCorrect) {
                            rowCls = "border-accent-red bg-accent-red-tint";
                            letterCls = "border-accent-red bg-accent-red text-on-accent";
                            statusTag = { text: "Bạn chọn", cls: "text-accent-red" };
                          } else if (!chosen && isCorrect) {
                            rowCls = "border-dashed border-status-save bg-status-save-tint/50";
                            letterCls = "border-status-save bg-paper-sheet text-status-save";
                            statusTag = { text: "Đáp án đúng", cls: "text-status-save" };
                          }
                        } else if (chosen) {
                          rowCls = "border-accent-teal bg-accent-teal-tint";
                          letterCls = "border-accent-teal bg-accent-teal text-on-accent";
                          statusTag = { text: "Bạn chọn", cls: "text-accent-teal" };
                        }

                        return (
                          <div
                            key={c.id}
                            className={`flex flex-col gap-1.5 rounded border px-3 py-2.5 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-3 ${rowCls}`}
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2.5">
                              <span
                                className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold ${letterCls}`}
                              >
                                {letter}
                              </span>
                              <MathContent
                                html={c.content}
                                className="min-w-0 flex-1 leading-relaxed"
                              />
                            </div>

                            {statusTag || (result.canViewCorrectAnswers && isCorrect) ? (
                              <div className="flex shrink-0 items-center gap-1.5 pl-8 pt-0.5 sm:pl-0">
                                {statusTag ? (
                                  <span className={`text-[11px] font-semibold ${statusTag.cls}`}>
                                    {statusTag.text}
                                  </span>
                                ) : null}
                                {result.canViewCorrectAnswers && isCorrect ? (
                                  <CheckCircle2 className="h-4 w-4 text-status-save" />
                                ) : chosen && result.canViewCorrectAnswers && !isCorrect ? (
                                  <XCircle className="h-4 w-4 text-accent-red" />
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {result.canViewCorrectAnswers && q.explanation ? (
                    <div className="rounded border border-paper-rule bg-paper-canvas p-3 text-xs text-ink-secondary">
                      <strong className="text-ink-primary">Lời giải:</strong>{" "}
                      <MathContent html={q.explanation} className="mt-1" />
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Cột phải: Bảng OMR kết quả */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto">{omrPanel}</div>
        </aside>
      </div>

      {/* Nút mở bảng đáp án trên Mobile */}
      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 lg:hidden">
        <Button onClick={() => setMobileOmrOpen(true)}>
          <ListChecks className="h-4 w-4" />
          Bảng đáp án ({result.summary.totalQuestions})
        </Button>
      </div>

      <Modal
        open={mobileOmrOpen}
        onClose={() => setMobileOmrOpen(false)}
        title="Bảng đáp án bài làm"
      >
        {omrPanel}
      </Modal>
        </>
      ) : null}

      <Modal
        open={retryConfirmOpen}
        onClose={() => {
          if (!retrying) setRetryConfirmOpen(false);
        }}
        title="Bắt đầu lượt làm bài mới?"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={retrying}
              onClick={() => setRetryConfirmOpen(false)}
            >
              Để sau
            </Button>
            <Button disabled={retrying} onClick={() => void handleConfirmClassRetry()}>
              {retrying ? "Đang vào phòng thi..." : "Bắt đầu làm bài ngay"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-primary">
          <p>
            Bạn sắp bắt đầu một lượt làm bài mới cho đề{" "}
            <strong>{result.assignmentTitle}</strong> ({result.summary.totalQuestions} câu hỏi).
          </p>
          <p className="text-xs text-ink-secondary">
            Đồng hồ đếm ngược sẽ bắt đầu tính ngay khi bạn bấm &ldquo;Bắt đầu làm bài ngay&rdquo;.
          </p>
          {retryError ? (
            <div className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red">
              {retryError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
