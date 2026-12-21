"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Download, PenLine } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { FAST_TRANSITION, PAPER_TRANSITION, SHEET_TRANSITION, TAB_SPRING } from "@/lib/motion";

type StatsPayload = {
  assignmentTitle: string;
  submittedCount: number;
  totalStudents: number;
  average: number;
  highest: number;
  lowest: number;
  distribution: Array<{ label: string; count: number }>;
  missingStudents: Array<{ id: string; name: string; email: string }>;
};

type SubmissionsPayload = {
  id: string;
  title: string;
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

export function TeacherGradingClient() {
  const { id } = useParams<{ id: string }>();
  const [stats, setStats] = React.useState<StatsPayload | null>(null);
  const [subs, setSubs] = React.useState<SubmissionsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"grade" | "stats">("grade");
  const [attemptIdx, setAttemptIdx] = React.useState(0);

  const [scoreInput, setScoreInput] = React.useState("");
  const [feedbackInput, setFeedbackInput] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [saveMsg, setSaveMsg] = React.useState<string | null>(null);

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E4DDD0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">
            {stats.assignmentTitle}
          </h1>
          <div className="mt-2 flex gap-4 text-sm">
            <button
              type="button"
              onClick={() => setTab("grade")}
              className={`relative pb-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                tab === "grade"
                  ? "text-[#B9382C]"
                  : "text-[#57534E] hover:text-[#1A1918]"
              }`}
            >
              Chấm bài tự luận
              {tab === "grade" ? (
                <m.span
                  layoutId="grading-tab-indicator"
                  transition={TAB_SPRING}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#B9382C]"
                />
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setTab("stats")}
              className={`relative pb-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                tab === "stats"
                  ? "text-[#0F3D3E]"
                  : "text-[#57534E] hover:text-[#1A1918]"
              }`}
            >
              Thống kê & Chưa nộp
              {tab === "stats" ? (
                <m.span
                  layoutId="grading-tab-indicator"
                  transition={TAB_SPRING}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F3D3E]"
                />
              ) : null}
            </button>
          </div>
        </div>

        <a href={`/api/v1/assignments/${id}/export.csv`}>
          <Button variant="secondary" size="sm">
            <Download className="h-4 w-4" />
            Xuất CSV
          </Button>
        </a>
      </div>

      {/* 4 chỉ số thống kê */}
      <div className="grid grid-cols-2 divide-y divide-[#E4DDD0] rounded border border-[#E4DDD0] bg-[#FFFDF9] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: "Điểm trung bình", value: stats.average.toFixed(2) },
          { label: "Điểm cao nhất", value: stats.highest.toFixed(2) },
          { label: "Điểm thấp nhất", value: stats.lowest.toFixed(2) },
          { label: "Tỉ lệ nộp", value: `${stats.submittedCount}/${stats.totalStudents}` },
        ].map((item) => (
          <div key={item.label} className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#57534E]">
              {item.label}
            </p>
            <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#1A1918]">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "stats" ? (
          <m.div
            key="tab-stats"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAPER_TRANSITION}
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
          <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5">
            <h2 className="mb-4 font-editorial text-lg font-semibold text-[#1A1918]">
              Phân bố điểm
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.distribution}>
                  <XAxis dataKey="label" tick={{ fill: "#57534E", fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: "#57534E", fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0F3D3E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5">
            <h2 className="mb-4 font-editorial text-lg font-semibold text-[#1A1918]">
              Sinh viên chưa nộp ({stats.missingStudents.length})
            </h2>
            {stats.missingStudents.length === 0 ? (
              <p className="text-sm text-[#2D6A4F]">Tất cả sinh viên trong lớp đã nộp bài.</p>
            ) : (
              <ul className="divide-y divide-[#E4DDD0] text-sm">
                {stats.missingStudents.map((s) => (
                  <li key={s.id} className="flex justify-between py-2.5">
                    <span className="font-medium text-[#1A1918]">{s.name}</span>
                    <span className="text-[#57534E]">{s.email}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
              <span className="text-[#57534E]">Bài làm của:</span>
              <select
                value={attemptIdx}
                onChange={(e) => setAttemptIdx(Number(e.target.value))}
                className="h-9 rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 text-sm font-medium text-[#1A1918]"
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
              <div className="lg:col-span-7 rounded border border-[#E4DDD0] bg-[#FFFDF9] p-6">
                <div className="paper-margin-line pl-5 space-y-4">
                  <div className="border-b border-[#E4DDD0] pb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      Đề bài tự luận ({activeEssayQ.points} điểm)
                    </span>
                    <MathContent html={activeEssayQ.contentHtml} className="mt-2 text-sm" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                      Bài làm của {activeAttempt.student.name}
                    </span>
                    <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#1A1918]">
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
                className="lg:col-span-5 lg:sticky lg:top-6 lg:self-start rounded border border-[#B9382C]/50 bg-[#FFFDF9] p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#B9382C]">
                  <PenLine className="h-4 w-4" />
                  <h2 className="font-editorial text-lg font-semibold">Chấm bút đỏ</h2>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1A1918]">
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
                      className="font-mono-num h-12 w-32 rounded border border-[#B9382C]/50 bg-[#FDF0EE] px-3 text-xl font-bold text-[#B9382C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9382C]"
                    />
                    <span className="font-mono-num text-sm text-[#57534E]">
                      / {activeEssayQ.points.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1A1918]">
                    Lời phê của giảng viên
                  </label>
                  <textarea
                    rows={4}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Ghi nhận xét chi tiết cho bài làm..."
                    className="w-full rounded border border-[#E4DDD0] bg-[#FDF0EE]/60 p-3 text-sm text-[#B9382C] placeholder:text-[#8C857B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9382C]"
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
                      className="text-xs font-medium text-[#2D6A4F]"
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
