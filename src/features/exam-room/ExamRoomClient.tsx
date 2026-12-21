"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  ListChecks,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { EASE_PAPER_OUT } from "@/lib/motion";

type ExamQuestionDto = {
  id: string;
  type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "ESSAY";
  contentHtml: string;
  points: number;
  choices: Array<{ id: string; content: string }>;
  savedAnswer: {
    selectedChoiceIds: string[];
    essayText: string | null;
    flagged: boolean;
  };
};

type ExamPayload = {
  attemptId: string;
  assignmentTitle: string;
  deadlineAt: string;
  serverNow: string;
  status: string;
  questions: ExamQuestionDto[];
};

type LocalDraft = Record<
  string,
  { selectedChoiceIds: string[]; essayText: string; flagged: boolean }
>;

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function ExamRoomClient() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const [exam, setExam] = React.useState<ExamPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [navDir, setNavDir] = React.useState<1 | -1>(1);
  const [drafts, setDrafts] = React.useState<LocalDraft>({});
  const [remainingSec, setRemainingSec] = React.useState<number>(0);
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "offline">("saved");
  const [lastSavedText, setLastSavedText] = React.useState<string>("");
  const [submitOpen, setSubmitOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [mobileOmrOpen, setMobileOmrOpen] = React.useState(false);

  const dirtySetRef = React.useRef<Set<string>>(new Set());
  const storageKey = `grada:draft:${attemptId}`;

  const loadExam = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/attempts/${attemptId}/exam`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được đề thi.");
        return;
      }
      if (data.status !== "IN_PROGRESS") {
        router.replace(`/student/results/${attemptId}`);
        return;
      }
      setExam(data);

      const serverOffset = new Date(data.serverNow).getTime() - Date.now();
      const deadlineMs = new Date(data.deadlineAt).getTime();
      setRemainingSec(Math.max(0, Math.floor((deadlineMs - (Date.now() + serverOffset)) / 1000)));

      let localSaved: LocalDraft = {};
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) localSaved = JSON.parse(raw) as LocalDraft;
      } catch {
        localSaved = {};
      }

      const merged: LocalDraft = {};
      for (const q of data.questions as ExamQuestionDto[]) {
        merged[q.id] = localSaved[q.id] ?? {
          selectedChoiceIds: q.savedAnswer.selectedChoiceIds,
          essayText: q.savedAnswer.essayText ?? "",
          flagged: q.savedAnswer.flagged,
        };
      }
      setDrafts(merged);
    } catch {
      setError("Lỗi kết nối phòng thi.");
    } finally {
      setLoading(false);
    }
  }, [attemptId, router, storageKey]);

  React.useEffect(() => {
    loadExam();
  }, [loadExam]);

  const flushQuestion = React.useCallback(
    async (questionId: string, payload: LocalDraft[string]) => {
      setSaveStatus("saving");
      try {
        const res = await fetch(`/api/v1/attempts/${attemptId}/answers/${questionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Save failed");
        dirtySetRef.current.delete(questionId);
        setSaveStatus("saved");
        const now = new Date();
        setLastSavedText(
          `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
        );
      } catch {
        setSaveStatus("offline");
      }
    },
    [attemptId]
  );

  const flushAllDirty = React.useCallback(async () => {
    const ids = Array.from(dirtySetRef.current);
    for (const qId of ids) {
      const payload = drafts[qId];
      if (payload) {
        await flushQuestion(qId, payload);
      }
    }
  }, [drafts, flushQuestion]);

  const handleSubmit = React.useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await flushAllDirty();
      const res = await fetch(`/api/v1/attempts/${attemptId}/submit`, {
        method: "POST",
      });
      if (res.ok) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
        router.replace(`/student/results/${attemptId}`);
      }
    } finally {
      setSubmitting(false);
    }
  }, [attemptId, flushAllDirty, router, storageKey, submitting]);

  // Countdown + auto-submit khi hết giờ
  React.useEffect(() => {
    if (!exam) return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [exam, handleSubmit]);

  // Autosave định kỳ mỗi 30 giây & khi có mạng trở lại
  React.useEffect(() => {
    if (!exam) return;
    const interval = setInterval(() => {
      if (dirtySetRef.current.size > 0) {
        void flushAllDirty();
      }
    }, 30000);
    const onOnline = () => {
      void flushAllDirty();
    };
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", onOnline);
    };
  }, [exam, flushAllDirty]);

  const updateAnswer = (questionId: string, patch: Partial<LocalDraft[string]>) => {
    setDrafts((prev) => {
      const curr = prev[questionId] ?? {
        selectedChoiceIds: [],
        essayText: "",
        flagged: false,
      };
      const updated = { ...curr, ...patch };
      const next = { ...prev, [questionId]: updated };
      dirtySetRef.current.add(questionId);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota error
      }
      return next;
    });
  };

  const navigateTo = (nextIdx: number) => {
    if (!exam) return;
    const currQ = exam.questions[currentIdx];
    if (currQ && dirtySetRef.current.has(currQ.id) && drafts[currQ.id]) {
      void flushQuestion(currQ.id, drafts[currQ.id]!);
    }
    setNavDir(nextIdx >= currentIdx ? 1 : -1);
    setCurrentIdx(nextIdx);
    setMobileOmrOpen(false);
  };

  // Phím tắt <- / -> và 1-4
  React.useEffect(() => {
    if (!exam) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (e.key === "ArrowLeft" && currentIdx > 0) {
        navigateTo(currentIdx - 1);
      } else if (e.key === "ArrowRight" && currentIdx < exam.questions.length - 1) {
        navigateTo(currentIdx + 1);
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const q = exam.questions[currentIdx];
        const idx = Number(e.key) - 1;
        if (q && (q.type === "SINGLE_CHOICE" || q.type === "TRUE_FALSE") && q.choices[idx]) {
          updateAnswer(q.id, { selectedChoiceIds: [q.choices[idx]!.id] });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, currentIdx]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <LoadingSkeleton rows={5} />
      </main>
    );
  }
  if (error || !exam) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <ErrorState message={error || "Không tìm thấy phòng thi."} onRetry={loadExam} />
      </main>
    );
  }

  const currentQuestion = exam.questions[currentIdx]!;
  const currentDraft = drafts[currentQuestion.id] ?? {
    selectedChoiceIds: [],
    essayText: "",
    flagged: false,
  };

  const answeredCount = exam.questions.filter((q) => {
    const d = drafts[q.id];
    if (!d) return false;
    return q.type === "ESSAY" ? d.essayText.trim().length > 0 : d.selectedChoiceIds.length > 0;
  }).length;

  const isLowTime = remainingSec < 300;
  const progressPct = Math.round((answeredCount / exam.questions.length) * 100);

  const flaggedIndices = exam.questions
    .map((q, idx) => (drafts[q.id]?.flagged ? idx : -1))
    .filter((idx) => idx >= 0);

  const unansweredIndices = exam.questions
    .map((q, idx) => {
      const d = drafts[q.id];
      const done =
        q.type === "ESSAY"
          ? (d?.essayText.trim().length ?? 0) > 0
          : (d?.selectedChoiceIds.length ?? 0) > 0;
      return done ? -1 : idx;
    })
    .filter((idx) => idx >= 0);

  const jumpNextInList = (indices: number[]) => {
    if (indices.length === 0) return;
    const next = indices.find((idx) => idx > currentIdx) ?? indices[0]!;
    navigateTo(next);
  };

  const omrPanel = (
    <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-4 space-y-4">
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-[#1A1918]">
          <span>Phiếu tô trắc nghiệm (OMR)</span>
          <span className="font-mono-num text-[#0F3D3E]">
            {answeredCount}/{exam.questions.length}
          </span>
        </div>
        {/* Thước đo tiến độ */}
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-[#F2ECE1]">
          <div
            className="h-full bg-[#0F3D3E] transition-[width] duration-300 ease-[var(--ease-paper-out)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#57534E]">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-[#0F3D3E]" /> Đã tô
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] border-2 border-[#1A1918] bg-[#FFFDF9]" /> Đang
          xem
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] border border-[#B45309] bg-[#FEF3C7]" /> Xem lại
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-[#F2ECE1]" /> Chưa tô
        </span>
      </div>

      {flaggedIndices.length > 0 || unansweredIndices.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          {flaggedIndices.length > 0 ? (
            <button
              type="button"
              onClick={() => jumpNextInList(flaggedIndices)}
              className="w-full rounded border border-[#B45309]/40 bg-[#FEF3C7] px-2.5 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#B45309] hover:text-[#FFFDF9] cursor-pointer"
            >
              Xem lại tiếp theo ({flaggedIndices.length})
            </button>
          ) : null}
          {unansweredIndices.length > 0 ? (
            <button
              type="button"
              onClick={() => jumpNextInList(unansweredIndices)}
              className="w-full rounded border border-[#0F3D3E]/30 bg-[#E6F0EF] px-2.5 py-1.5 text-xs font-semibold text-[#0F3D3E] transition-colors hover:bg-[#0F3D3E] hover:text-[#FFFDF9] cursor-pointer"
            >
              Câu chưa làm ({unansweredIndices.length})
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-5 gap-2">
        {exam.questions.map((q, idx) => {
          const d = drafts[q.id];
          const isDone =
            q.type === "ESSAY"
              ? (d?.essayText.trim().length ?? 0) > 0
              : (d?.selectedChoiceIds.length ?? 0) > 0;
          const isFlagged = Boolean(d?.flagged);
          const isCurrent = idx === currentIdx;

          let cls = "bg-[#F2ECE1] text-[#57534E] border border-transparent";
          if (isFlagged) {
            cls = "bg-[#FEF3C7] text-[#B45309] border border-[#B45309]";
          } else if (isDone) {
            cls = "bg-[#0F3D3E] text-[#FFFDF9] border border-[#0F3D3E]";
          }
          if (isCurrent) {
            cls += " ring-2 ring-[#1A1918] ring-offset-1";
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => navigateTo(idx)}
              className={`font-mono-num h-9 rounded text-xs font-semibold transition-[background-color,color,border-color,transform,box-shadow] duration-150 active:scale-95 cursor-pointer ${cls}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      {/* Sticky Header tối giản chống nhiễu */}
      <header className="sticky top-0 z-40 border-b border-[#E4DDD0] bg-[#FFFDF9]/95 backdrop-blur-[2px]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <GradaWordmark href="/student" />
            <span className="hidden h-4 w-px bg-[#E4DDD0] sm:inline-block" />
            <span className="hidden truncate text-sm font-medium text-[#1A1918] sm:inline">
              {exam.assignmentTitle}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs sm:inline-flex">
              {saveStatus === "offline" ? (
                <span className="inline-flex items-center gap-1 text-[#B45309]">
                  <WifiOff className="h-3.5 w-3.5" />
                  Mất mạng — đã lưu tạm trên máy
                </span>
              ) : saveStatus === "saving" ? (
                <span className="text-[#57534E]">Đang lưu...</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#2D6A4F]">
                  <Check className="h-3.5 w-3.5" />
                  {lastSavedText ? `Đã lưu lúc ${lastSavedText}` : "Đã đồng bộ"}
                </span>
              )}
            </span>

            <div
              className={`font-mono-num inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-base font-semibold transition-colors duration-200 ${
                isLowTime
                  ? "animate-low-time border-[#B9382C] bg-[#FDF0EE] text-[#B9382C]"
                  : "border-[#E4DDD0] bg-[#F2ECE1] text-[#1A1918]"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatSeconds(remainingSec)}
            </div>

            <Button size="sm" onClick={() => setSubmitOpen(true)}>
              Nộp bài
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Cột trái: Tờ giấy thi */}
        <section className="lg:col-span-8">
          <div className="overflow-hidden rounded border border-[#E4DDD0] bg-[#FFFDF9] p-6 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={currentQuestion.id}
                initial={{ opacity: 0, x: navDir * 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: navDir * -10 }}
                transition={{ duration: 0.18, ease: EASE_PAPER_OUT }}
              >
                <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-3">
                  <span className="font-mono-num text-sm font-semibold text-[#0F3D3E]">
                    Câu {currentIdx + 1} / {exam.questions.length}
                  </span>
                  <span className="font-mono-num text-xs text-[#57534E]">
                    ({currentQuestion.points} điểm)
                  </span>
                </div>

                <div className="mt-5 max-w-[72ch]">
                  <MathContent
                    html={currentQuestion.contentHtml}
                    className="text-base leading-[1.65]"
                  />
                </div>

                <div className="mt-6 space-y-3">
                  {currentQuestion.type === "ESSAY" ? (
                    <textarea
                      rows={8}
                      value={currentDraft.essayText}
                      onChange={(e) =>
                        updateAnswer(currentQuestion.id, { essayText: e.target.value })
                      }
                      placeholder="Trình bày câu trả lời tự luận của bạn tại đây..."
                      className="w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] p-4 text-sm leading-relaxed text-[#1A1918] transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
                    />
                  ) : (
                    currentQuestion.choices.map((choice, cIdx) => {
                      const selected = currentDraft.selectedChoiceIds.includes(choice.id);
                      const letter = String.fromCharCode(65 + cIdx);
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => {
                            if (currentQuestion.type === "MULTIPLE_CHOICE") {
                              const nextIds = selected
                                ? currentDraft.selectedChoiceIds.filter((id) => id !== choice.id)
                                : [...currentDraft.selectedChoiceIds, choice.id];
                              updateAnswer(currentQuestion.id, { selectedChoiceIds: nextIds });
                            } else {
                              updateAnswer(currentQuestion.id, { selectedChoiceIds: [choice.id] });
                            }
                          }}
                          className={`flex w-full items-start gap-3 rounded border p-4 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.995] cursor-pointer ${
                            selected
                              ? "border-[#0F3D3E] bg-[#E6F0EF]"
                              : "border-[#E4DDD0] bg-[#FFFDF9] hover:border-[#CFC6B6]"
                          }`}
                        >
                          <m.span
                            animate={selected ? { scale: [0.86, 1.05, 1] } : { scale: 1 }}
                            transition={{ duration: 0.18, ease: EASE_PAPER_OUT }}
                            className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold transition-colors duration-150 ${
                              selected
                                ? "border-[#0F3D3E] bg-[#0F3D3E] text-[#FFFDF9]"
                                : "border-[#CFC6B6] bg-[#FAF7F2] text-[#57534E]"
                            }`}
                          >
                            {letter}
                          </m.span>
                          <MathContent html={choice.content} className="text-sm leading-relaxed" />
                        </button>
                      );
                    })
                  )}
                </div>
              </m.div>
            </AnimatePresence>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DDD0] pt-5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const nextFlag = !currentDraft.flagged;
                  updateAnswer(currentQuestion.id, { flagged: nextFlag });
                  void flushQuestion(currentQuestion.id, {
                    ...currentDraft,
                    flagged: nextFlag,
                  });
                }}
                className={
                  currentDraft.flagged ? "border-[#B45309] bg-[#FEF3C7] text-[#B45309]" : ""
                }
              >
                <Flag className="h-3.5 w-3.5" />
                {currentDraft.flagged ? "Bỏ đánh dấu" : "Đánh dấu xem lại"}
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => navigateTo(currentIdx - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Câu trước
                </Button>
                <Button
                  size="sm"
                  disabled={currentIdx === exam.questions.length - 1}
                  onClick={() => navigateTo(currentIdx + 1)}
                >
                  Câu sau
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Cột phải: Phiếu OMR trên desktop */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto">{omrPanel}</div>
        </aside>
      </main>

      {/* Nút mở Phiếu OMR trên Mobile */}
      <div className="fixed bottom-4 right-4 z-30 lg:hidden">
        <Button onClick={() => setMobileOmrOpen(true)}>
          <ListChecks className="h-4 w-4" />
          Phiếu OMR ({answeredCount}/{exam.questions.length})
        </Button>
      </div>

      <Modal
        open={mobileOmrOpen}
        onClose={() => setMobileOmrOpen(false)}
        title="Phiếu tô trắc nghiệm"
      >
        {omrPanel}
      </Modal>

      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Xác nhận nộp bài"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSubmitOpen(false)}>
              Làm tiếp
            </Button>
            <Button disabled={submitting} onClick={handleSubmit}>
              {submitting ? "Đang nộp..." : "Xác nhận nộp bài"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#1A1918]">
          Bạn đã trả lời{" "}
          <strong className="font-mono-num text-[#0F3D3E]">
            {answeredCount}/{exam.questions.length}
          </strong>{" "}
          câu hỏi.
          {answeredCount < exam.questions.length
            ? " Vẫn còn câu chưa trả lời, bạn có chắc chắn muốn nộp bài không?"
            : " Bạn đã hoàn thành tất cả câu hỏi."}
        </p>
      </Modal>
    </div>
  );
}
