"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, PenLine, XCircle } from "lucide-react";
import { MathContent } from "@/components/ui/MathContent";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type ResultPayload = {
  attemptId: string;
  assignmentTitle: string;
  className: string;
  studentName: string;
  status: string;
  autoScore: number;
  manualScore: number | null;
  totalScore: number;
  maxPoints: number;
  canViewCorrectAnswers: boolean;
  questions: Array<{
    id: string;
    type: string;
    contentHtml: string;
    points: number;
    selectedChoiceIds: string[];
    essayText: string | null;
    manualScore: number | null;
    feedback: string | null;
    explanation: string | null;
    choices: Array<{ id: string; content: string; isCorrect?: boolean }>;
  }>;
};

export function StudentResultClient() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [result, setResult] = React.useState<ResultPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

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

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/student"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#0F3D3E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại trang học sinh
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded border border-[#E4DDD0] bg-[#FFFDF9] p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#57534E]">
              {result.className}
            </p>
            <h1 className="mt-1 font-editorial text-2xl font-semibold text-[#1A1918]">
              {result.assignmentTitle}
            </h1>
            <p className="mt-1 text-xs text-[#57534E]">
              Trạng thái:{" "}
              {result.status === "GRADED" ? "Đã hoàn tất chấm điểm" : "Đang chờ chấm tự luận"}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-[#57534E]">Tổng điểm</p>
            <p className="font-mono-num text-3xl font-bold text-[#0F3D3E]">
              {result.totalScore.toFixed(2)}{" "}
              <span className="text-base font-normal text-[#57534E]">
                / {result.maxPoints.toFixed(2)}
              </span>
            </p>
          </div>
        </div>
      </div>

      {!result.canViewCorrectAnswers ? (
        <div className="rounded border border-[#E4DDD0] bg-[#F2ECE1] px-4 py-3 text-sm text-[#57534E]">
          Giảng viên đã thiết lập ẩn đáp án chi tiết cho bài thi này (hoặc chỉ hiện sau khi đóng
          hạn nộp).
        </div>
      ) : null}

      <div className="space-y-4">
        {result.questions.map((q, idx) => (
          <div key={q.id} className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-2 text-xs">
              <span className="font-mono-num font-semibold text-[#0F3D3E]">Câu {idx + 1}</span>
              <span className="font-mono-num text-[#57534E]">{q.points} điểm</span>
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
                {q.choices.map((c) => {
                  const chosen = q.selectedChoiceIds.includes(c.id);
                  const isCorrect = c.isCorrect === true;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between rounded border px-3 py-2 text-sm ${
                        result.canViewCorrectAnswers && isCorrect
                          ? "border-[#2D6A4F] bg-[#E8F3EC]"
                          : chosen && result.canViewCorrectAnswers && !isCorrect
                          ? "border-[#B9382C] bg-[#FDF0EE]"
                          : chosen
                          ? "border-[#0F3D3E] bg-[#E6F0EF]"
                          : "border-[#E4DDD0]"
                      }`}
                    >
                      <MathContent html={c.content} />
                      {result.canViewCorrectAnswers && isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D6A4F]" />
                      ) : chosen && result.canViewCorrectAnswers && !isCorrect ? (
                        <XCircle className="h-4 w-4 shrink-0 text-[#B9382C]" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {result.canViewCorrectAnswers && q.explanation ? (
              <div className="rounded bg-[#FAF7F2] p-3 text-xs text-[#57534E]">
                <strong>Giải thích:</strong> <MathContent html={q.explanation} className="mt-1" />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
