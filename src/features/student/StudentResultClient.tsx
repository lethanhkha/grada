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
        cls: "border-[#2D6A4F]/30 bg-[#E8F3EC] text-[#2D6A4F]",
      };
    case "incorrect":
      return {
        label: "Sai",
        cls: "border-[#B9382C]/30 bg-[#FDF0EE] text-[#B9382C]",
      };
    case "pending_manual":
      return {
        label: "Chờ chấm",
        cls: "border-[#B45309]/30 bg-[#FEF3C7] text-[#B45309]",
      };
    case "unanswered":
      return {
        label: "Chưa trả lời",
        cls: "border-[#E4DDD0] bg-[#F2ECE1] text-[#57534E]",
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
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRetryError(data?.error?.message || "Không thể bắt đầu lượt làm bài mới.");
        return;
      }
      if (data?.attemptId) {
        navigating = true;
        router.push(`/student/exam/${data.attemptId}`);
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
    <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-4 space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-[#1A1918]">
        <span>Bảng đáp án bài làm</span>
        <span className="font-mono-num text-[#0F3D3E]">
          {result.summary.totalQuestions} câu
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#57534E]">
        {result.canViewCorrectAnswers ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[2px] bg-[#2D6A4F]" /> Đúng (
              {result.summary.correctCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[2px] bg-[#B9382C]" /> Sai (
              {result.summary.incorrectCount})
            </span>
          </>
        ) : (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] bg-[#0F3D3E]" /> Đã chọn
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-[#F2ECE1]" /> Chưa làm (
          {result.summary.unansweredCount})
        </span>
        {result.summary.pendingManualCount > 0 ? (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[2px] border border-[#B45309] bg-[#FEF3C7]" /> Chờ
            chấm ({result.summary.pendingManualCount})
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {result.questions.map((q, idx) => {
          let cls = "bg-[#F2ECE1] text-[#57534E] border border-transparent";
          if (q.outcome === "correct") {
            cls = "bg-[#2D6A4F] text-[#FFFDF9] border border-[#2D6A4F]";
          } else if (q.outcome === "incorrect") {
            cls = "bg-[#B9382C] text-[#FFFDF9] border border-[#B9382C]";
          } else if (q.outcome === "pending_manual") {
            cls = "bg-[#FEF3C7] text-[#B45309] border border-[#B45309]";
          } else if (q.outcome === "hidden") {
            cls = "bg-[#0F3D3E] text-[#FFFDF9] border border-[#0F3D3E]";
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={result.isGuest ? "/" : "/student"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#0F3D3E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {result.isGuest ? "Về trang chủ Grada" : "Quay lại trang học sinh"}
        </Link>
      </div>

      {/* Header tổng quan */}
      <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#57534E]">
              {result.className}
            </p>
            <h1 className="font-editorial text-xl font-semibold text-[#1A1918] sm:text-2xl">
              {result.assignmentTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-[#0F3D3E]" />
                {result.studentName}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#0F3D3E]" />
                Thời gian làm: {formatDuration(result.durationSeconds)}
              </span>
              <span>
                Trạng thái:{" "}
                <strong className="font-medium text-[#1A1918]">
                  {result.status === "GRADED" ? "Đã hoàn tất chấm điểm" : "Đang chờ chấm tự luận"}
                </strong>
              </span>
              {result.attemptNumber ? (
                <span className="font-mono-num rounded bg-[#F2ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#1A1918]">
                  Lần làm #{result.attemptNumber}
                </span>
              ) : null}
            </div>
          </div>

          <div className="w-full border-t border-[#E4DDD0] pt-3 sm:w-auto sm:border-t-0 sm:pt-0 sm:text-right">
            <p className="text-xs uppercase tracking-wider text-[#57534E]">Tổng điểm</p>
            <p className="font-mono-num text-3xl font-bold text-[#0F3D3E]">
              {result.totalScore.toFixed(2)}{" "}
              <span className="text-base font-normal text-[#57534E]">
                / {result.maxPoints.toFixed(2)}
              </span>
            </p>
            <p className="font-mono-num text-xs text-[#57534E]">Đạt {scorePct}%</p>
          </div>
        </div>

        {(result.siblingAttempts?.length ?? 0) > 1 ? (
          <div className="mt-4 border-t border-[#E4DDD0] pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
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
                        ? "border-[#0F3D3E] bg-[#0F3D3E] text-[#FFFDF9]"
                        : "border-[#E4DDD0] bg-[#FAF7F2] text-[#1A1918] hover:border-[#0F3D3E] hover:text-[#0F3D3E]"
                    }`}
                  >
                    Lần {sib.attemptNumber} · {sib.totalScore.toFixed(2)}đ
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#E4DDD0] pt-4 sm:grid-cols-4">
          {result.canViewCorrectAnswers ? (
            <>
              <div className="rounded border border-[#2D6A4F]/25 bg-[#E8F3EC]/60 px-3 py-2">
                <p className="text-[11px] font-medium text-[#2D6A4F]">Câu đúng</p>
                <p className="font-mono-num mt-0.5 text-lg font-bold text-[#2D6A4F]">
                  {result.summary.correctCount}
                </p>
              </div>
              <div className="rounded border border-[#B9382C]/25 bg-[#FDF0EE]/60 px-3 py-2">
                <p className="text-[11px] font-medium text-[#B9382C]">Câu sai</p>
                <p className="font-mono-num mt-0.5 text-lg font-bold text-[#B9382C]">
                  {result.summary.incorrectCount}
                </p>
              </div>
            </>
          ) : (
            <div className="rounded border border-[#0F3D3E]/25 bg-[#E6F0EF]/60 px-3 py-2">
              <p className="text-[11px] font-medium text-[#0F3D3E]">Đã trả lời</p>
              <p className="font-mono-num mt-0.5 text-lg font-bold text-[#0F3D3E]">
                {result.summary.totalQuestions - result.summary.unansweredCount}
              </p>
            </div>
          )}

          <div className="rounded border border-[#E4DDD0] bg-[#FAF7F2] px-3 py-2">
            <p className="text-[11px] font-medium text-[#57534E]">Chưa trả lời</p>
            <p className="font-mono-num mt-0.5 text-lg font-bold text-[#1A1918]">
              {result.summary.unansweredCount}
            </p>
          </div>

          {result.summary.pendingManualCount > 0 ? (
            <div className="rounded border border-[#B45309]/25 bg-[#FEF3C7]/60 px-3 py-2">
              <p className="text-[11px] font-medium text-[#B45309]">Chờ chấm tự luận</p>
              <p className="font-mono-num mt-0.5 text-lg font-bold text-[#B45309]">
                {result.summary.pendingManualCount}
              </p>
            </div>
          ) : null}
        </div>

        {/* Hành động chính sau khi nộp bài */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#E4DDD0] pt-4">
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
          <div className="mt-3 rounded border border-[#B9382C]/40 bg-[#FDF0EE] px-3 py-2 text-xs text-[#B9382C]">
            {retryError}
          </div>
        ) : null}
      </div>

      {showAnswers ? (
        <>
          {!result.canViewCorrectAnswers ? (
            <div className="rounded border border-[#E4DDD0] bg-[#F2ECE1] px-4 py-3 text-sm text-[#57534E]">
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
                      active: "border-[#0F3D3E] bg-[#0F3D3E] text-[#FFFDF9]",
                      inactive: "border-[#CFC6B6] bg-[#FFFDF9] text-[#1A1918] hover:bg-[#F2ECE1]",
                      countActive: "bg-[#FFFDF9]/20 text-[#FFFDF9]",
                      countInactive: "bg-[#F2ECE1] text-[#1A1918]",
                    },
                    correct: {
                      active: "border-[#2D6A4F] bg-[#2D6A4F] text-[#FFFDF9]",
                      inactive:
                        "border-[#2D6A4F]/40 bg-[#E8F3EC] text-[#2D6A4F] hover:bg-[#2D6A4F]/15",
                      countActive: "bg-[#FFFDF9]/20 text-[#FFFDF9]",
                      countInactive: "bg-[#2D6A4F]/15 text-[#2D6A4F]",
                    },
                    incorrect: {
                      active: "border-[#B9382C] bg-[#B9382C] text-[#FFFDF9]",
                      inactive:
                        "border-[#B9382C]/40 bg-[#FDF0EE] text-[#B9382C] hover:bg-[#B9382C]/15",
                      countActive: "bg-[#FFFDF9]/20 text-[#FFFDF9]",
                      countInactive: "bg-[#B9382C]/15 text-[#B9382C]",
                    },
                    unanswered: {
                      active: "border-[#57534E] bg-[#57534E] text-[#FFFDF9]",
                      inactive:
                        "border-[#CFC6B6] bg-[#F2ECE1] text-[#57534E] hover:bg-[#E4DDD0]",
                      countActive: "bg-[#FFFDF9]/20 text-[#FFFDF9]",
                      countInactive: "bg-[#FFFDF9] text-[#57534E]",
                    },
                    pending_manual: {
                      active: "border-[#B45309] bg-[#B45309] text-[#FFFDF9]",
                      inactive:
                        "border-[#B45309]/40 bg-[#FEF3C7] text-[#B45309] hover:bg-[#B45309]/15",
                      countActive: "bg-[#FFFDF9]/20 text-[#FFFDF9]",
                      countInactive: "bg-[#B45309]/15 text-[#B45309]",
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
            <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-8 text-center text-sm text-[#57534E]">
              Không có câu hỏi nào thuộc bộ lọc này.
            </div>
          ) : (
            filteredQuestions.map((q) => {
              const badge = outcomeBadge(q.outcome);
              return (
                <div
                  key={q.id}
                  id={`result-q-${q.displayIndex}`}
                  className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num font-semibold text-[#0F3D3E]">
                        Câu {q.displayIndex + 1}
                      </span>
                      <span className="rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2 py-0.5 text-[11px] text-[#57534E]">
                        {questionTypeLabel(q.type)}
                      </span>
                      {badge ? (
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                          {badge.label}
                        </span>
                      ) : null}
                    </div>

                    <span className="font-mono-num text-[#57534E]">
                      {q.earnedPoints !== null
                        ? `${q.earnedPoints.toFixed(2)} / ${q.points.toFixed(2)} điểm`
                        : `${q.points.toFixed(2)} điểm`}
                    </span>
                  </div>

                  <MathContent html={q.contentHtml} className="text-sm leading-relaxed" />

                  {q.type === "ESSAY" ? (
                    <div className="space-y-3">
                      <div className="paper-margin-line rounded border border-[#E4DDD0] bg-[#FAF7F2] p-3 text-sm">
                        {q.essayText || "(Chưa trả lời)"}
                      </div>
                      {q.manualScore !== null || q.feedback ? (
                        <div className="rounded border border-[#B9382C]/40 bg-[#FDF0EE] p-3 text-sm text-[#B9382C]">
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

                        let rowCls = "border-[#E4DDD0] bg-[#FFFDF9]";
                        let letterCls = "border-[#CFC6B6] bg-[#FAF7F2] text-[#57534E]";
                        let statusTag: { text: string; cls: string } | null = null;

                        if (result.canViewCorrectAnswers) {
                          if (chosen && isCorrect) {
                            rowCls = "border-[#2D6A4F] bg-[#E8F3EC]";
                            letterCls = "border-[#2D6A4F] bg-[#2D6A4F] text-[#FFFDF9]";
                            statusTag = { text: "Bạn chọn · Đúng", cls: "text-[#2D6A4F]" };
                          } else if (chosen && !isCorrect) {
                            rowCls = "border-[#B9382C] bg-[#FDF0EE]";
                            letterCls = "border-[#B9382C] bg-[#B9382C] text-[#FFFDF9]";
                            statusTag = { text: "Bạn chọn", cls: "text-[#B9382C]" };
                          } else if (!chosen && isCorrect) {
                            rowCls = "border-dashed border-[#2D6A4F] bg-[#E8F3EC]/50";
                            letterCls = "border-[#2D6A4F] bg-[#FFFDF9] text-[#2D6A4F]";
                            statusTag = { text: "Đáp án đúng", cls: "text-[#2D6A4F]" };
                          }
                        } else if (chosen) {
                          rowCls = "border-[#0F3D3E] bg-[#E6F0EF]";
                          letterCls = "border-[#0F3D3E] bg-[#0F3D3E] text-[#FFFDF9]";
                          statusTag = { text: "Bạn chọn", cls: "text-[#0F3D3E]" };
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
                                  <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" />
                                ) : chosen && result.canViewCorrectAnswers && !isCorrect ? (
                                  <XCircle className="h-4 w-4 text-[#B9382C]" />
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {result.canViewCorrectAnswers && q.explanation ? (
                    <div className="rounded border border-[#E4DDD0] bg-[#FAF7F2] p-3 text-xs text-[#57534E]">
                      <strong className="text-[#1A1918]">Lời giải:</strong>{" "}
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
        <div className="space-y-3 text-sm text-[#1A1918]">
          <p>
            Bạn sắp bắt đầu một lượt làm bài mới cho đề{" "}
            <strong>{result.assignmentTitle}</strong> ({result.summary.totalQuestions} câu hỏi).
          </p>
          <p className="text-xs text-[#57534E]">
            Đồng hồ đếm ngược sẽ bắt đầu tính ngay khi bạn bấm &ldquo;Bắt đầu làm bài ngay&rdquo;.
          </p>
          {retryError ? (
            <div className="rounded border border-[#B9382C]/40 bg-[#FDF0EE] px-3 py-2 text-xs text-[#B9382C]">
              {retryError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
