"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Keyboard,
  ListChecks,
  Rows3,
  Square,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { EASE_PAPER_OUT } from "@/lib/motion";
import { applyChoiceShortcut, parseChoiceNumberKey } from "./examShortcuts";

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
  assignmentId?: string;
  isPreview?: boolean;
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

function questionTypeLabel(type: ExamQuestionDto["type"]): string {
  switch (type) {
    case "MULTIPLE_CHOICE":
      return "Chọn nhiều đáp án";
    case "TRUE_FALSE":
      return "Đúng / Sai";
    case "ESSAY":
      return "Tự luận";
    default:
      return "Chọn 1 đáp án";
  }
}

function isSameDraft(a: LocalDraft[string], b: LocalDraft[string]): boolean {
  if (a.flagged !== b.flagged || a.essayText !== b.essayText) return false;
  if (a.selectedChoiceIds.length !== b.selectedChoiceIds.length) return false;
  return a.selectedChoiceIds.every((id, idx) => id === b.selectedChoiceIds[idx]);
}

const EXAM_VIEW_MODE_KEY = "grada:exam-view-mode";

export function ExamRoomClient() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const [exam, setExam] = React.useState<ExamPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [navDir, setNavDir] = React.useState<1 | -1>(1);
  const [viewMode, setViewMode] = React.useState<"list" | "single">("list");
  const [drafts, setDrafts] = React.useState<LocalDraft>({});
  const [remainingSec, setRemainingSec] = React.useState<number>(0);
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "offline">("saved");
  const [lastSavedText, setLastSavedText] = React.useState<string>("");
  const [submitOpen, setSubmitOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitPhase, setSubmitPhase] = React.useState<
    "idle" | "syncing" | "grading" | "redirecting"
  >("idle");
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [mobileOmrOpen, setMobileOmrOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const savedMode = localStorage.getItem(EXAM_VIEW_MODE_KEY);
      if (savedMode === "single" || savedMode === "list") {
        setViewMode(savedMode);
      }
    } catch {
      // ignore
    }
  }, []);

  const changeViewMode = React.useCallback((nextMode: "list" | "single") => {
    setViewMode(nextMode);
    try {
      localStorage.setItem(EXAM_VIEW_MODE_KEY, nextMode);
    } catch {
      // ignore
    }
  }, []);

  const dirtySetRef = React.useRef<Set<string>>(new Set());
  const submittingRef = React.useRef(false);
  const draftsRef = React.useRef<LocalDraft>({});
  const debounceTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const inFlightCountRef = React.useRef<number>(0);
  const examRef = React.useRef<ExamPayload | null>(null);
  const storageKey = `grada:draft:${attemptId}`;

  const flushQuestion = React.useCallback(
    async (questionId: string, payload: LocalDraft[string]): Promise<boolean> => {
      const snapshot = JSON.stringify({
        selectedChoiceIds: payload.selectedChoiceIds,
        essayText: payload.essayText,
        flagged: payload.flagged,
      });
      inFlightCountRef.current += 1;
      setSaveStatus("saving");
      try {
        const res = await fetch(`/api/v1/attempts/${attemptId}/answers/${questionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Save failed");

        const latest = draftsRef.current[questionId];
        const latestSnapshot = latest
          ? JSON.stringify({
              selectedChoiceIds: latest.selectedChoiceIds,
              essayText: latest.essayText,
              flagged: latest.flagged,
            })
          : "";
        if (latestSnapshot === snapshot) {
          dirtySetRef.current.delete(questionId);
        }

        const now = new Date();
        setLastSavedText(
          `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
        );
        if (inFlightCountRef.current <= 1) {
          setSaveStatus("saved");
        }
        return true;
      } catch {
        setSaveStatus("offline");
        return false;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      }
    },
    [attemptId]
  );

  const flushAllDirty = React.useCallback(async (): Promise<{ failedCount: number }> => {
    for (const timer of debounceTimersRef.current.values()) {
      clearTimeout(timer);
    }
    debounceTimersRef.current.clear();

    const ids = Array.from(dirtySetRef.current);
    const BATCH_SIZE = 8;
    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      const batch = ids.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (qId) => {
          const payload = draftsRef.current[qId];
          if (payload) {
            await flushQuestion(qId, payload);
          }
        })
      );
    }
    return { failedCount: dirtySetRef.current.size };
  }, [flushQuestion]);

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
      examRef.current = data;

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
      dirtySetRef.current.clear();
      for (const q of data.questions as ExamQuestionDto[]) {
        const serverDraft: LocalDraft[string] = {
          selectedChoiceIds: q.savedAnswer.selectedChoiceIds,
          essayText: q.savedAnswer.essayText ?? "",
          flagged: q.savedAnswer.flagged,
        };
        const localDraft = localSaved[q.id];
        if (localDraft && !isSameDraft(localDraft, serverDraft)) {
          merged[q.id] = localDraft;
          dirtySetRef.current.add(q.id);
        } else {
          merged[q.id] = serverDraft;
        }
      }
      draftsRef.current = merged;
      setDrafts(merged);
      if (dirtySetRef.current.size > 0) {
        void flushAllDirty();
      }
    } catch {
      setError("Lỗi kết nối phòng thi.");
    } finally {
      setLoading(false);
    }
  }, [attemptId, flushAllDirty, router, storageKey]);

  React.useEffect(() => {
    loadExam();
  }, [loadExam]);

  React.useEffect(() => {
    const timers = debounceTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  React.useEffect(() => {
    if (submitOpen) {
      router.prefetch(`/student/results/${attemptId}`);
    }
  }, [attemptId, router, submitOpen]);

  const handleSubmit = React.useCallback(
    async (force = false) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      let navigating = false;
      try {
        if (dirtySetRef.current.size > 0) {
          setSubmitPhase("syncing");
          const { failedCount } = await flushAllDirty();
          if (!force && failedCount > 0) {
            setSubmitError(
              `Không thể đồng bộ ${failedCount} câu trả lời lên máy chủ. Vui lòng kiểm tra kết nối mạng và bấm "Xác nhận nộp bài" lại.`
            );
            return;
          }
        }
        setSubmitPhase("grading");
        const res = await fetch(`/api/v1/attempts/${attemptId}/submit`, {
          method: "POST",
        });
        if (res.ok) {
          navigating = true;
          setSubmitPhase("redirecting");
          try {
            localStorage.removeItem(storageKey);
          } catch {
            // ignore
          }
          router.replace(`/student/results/${attemptId}`);
          return;
        }
        const data = await res.json().catch(() => null);
        setSubmitError(data?.error?.message || "Nộp bài không thành công. Vui lòng thử lại.");
      } catch {
        setSubmitError("Lỗi kết nối khi nộp bài. Vui lòng thử lại.");
      } finally {
        if (!navigating) {
          submittingRef.current = false;
          setSubmitting(false);
          setSubmitPhase("idle");
        }
      }
    },
    [attemptId, flushAllDirty, router, storageKey]
  );

  // Countdown + auto-submit khi hết giờ
  React.useEffect(() => {
    if (!exam) return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmit(true);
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

  const updateAnswer = React.useCallback(
    (questionId: string, patch: Partial<LocalDraft[string]>, opts?: { immediate?: boolean }) => {
      const curr = draftsRef.current[questionId] ?? {
        selectedChoiceIds: [],
        essayText: "",
        flagged: false,
      };
      const updated: LocalDraft[string] = { ...curr, ...patch };
      const next: LocalDraft = { ...draftsRef.current, [questionId]: updated };
      draftsRef.current = next;
      dirtySetRef.current.add(questionId);
      setDrafts(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota error
      }

      const prevTimer = debounceTimersRef.current.get(questionId);
      if (prevTimer) {
        clearTimeout(prevTimer);
        debounceTimersRef.current.delete(questionId);
      }

      if (opts?.immediate) {
        void flushQuestion(questionId, updated);
        return;
      }

      const q = examRef.current?.questions.find((item) => item.id === questionId);
      const delayMs = q?.type === "ESSAY" ? 800 : 350;
      const timer = setTimeout(() => {
        debounceTimersRef.current.delete(questionId);
        const latest = draftsRef.current[questionId];
        if (latest && dirtySetRef.current.has(questionId)) {
          void flushQuestion(questionId, latest);
        }
      }, delayMs);
      debounceTimersRef.current.set(questionId, timer);
    },
    [flushQuestion, storageKey]
  );

  const navigateTo = React.useCallback(
    (nextIdx: number) => {
      if (!examRef.current) return;
      const currQ = examRef.current.questions[currentIdx];
      if (currQ && dirtySetRef.current.has(currQ.id)) {
        const pendingTimer = debounceTimersRef.current.get(currQ.id);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          debounceTimersRef.current.delete(currQ.id);
        }
        const latest = draftsRef.current[currQ.id];
        if (latest) {
          void flushQuestion(currQ.id, latest);
        }
      }
      setNavDir(nextIdx >= currentIdx ? 1 : -1);
      setCurrentIdx(nextIdx);
      setMobileOmrOpen(false);
      if (viewMode === "list") {
        setTimeout(() => {
          document
            .getElementById(`exam-q-${nextIdx}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 40);
      }
    },
    [currentIdx, flushQuestion, viewMode]
  );

  // Phím tắt <- / ->, 1-9 (cả 1 đáp án & nhiều đáp án), F đánh dấu
  React.useEffect(() => {
    if (!exam) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (submitOpen || mobileOmrOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }

      if (e.key === "ArrowLeft" && currentIdx > 0) {
        e.preventDefault();
        navigateTo(currentIdx - 1);
      } else if (e.key === "ArrowRight" && currentIdx < exam.questions.length - 1) {
        e.preventDefault();
        navigateTo(currentIdx + 1);
      } else if (e.key.toLowerCase() === "f") {
        const q = exam.questions[currentIdx];
        if (q) {
          e.preventDefault();
          const currFlag = Boolean(draftsRef.current[q.id]?.flagged);
          updateAnswer(q.id, { flagged: !currFlag }, { immediate: true });
        }
      } else {
        const idx = parseChoiceNumberKey(e.key);
        if (idx === null) return;
        const q = exam.questions[currentIdx];
        const choice = q?.choices[idx];
        if (!q || !choice) return;
        const currentSelected = draftsRef.current[q.id]?.selectedChoiceIds ?? [];
        const nextIds = applyChoiceShortcut(q.type, currentSelected, choice.id);
        if (nextIds) {
          e.preventDefault();
          updateAnswer(q.id, { selectedChoiceIds: nextIds });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exam, currentIdx, mobileOmrOpen, navigateTo, submitOpen, updateAnswer]);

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
    <div className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-4">
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-ink-primary">
          <span>Phiếu tô trắc nghiệm (OMR)</span>
          <span className="font-mono-num text-accent-teal">
            {answeredCount}/{exam.questions.length}
          </span>
        </div>
        {/* Thước đo tiến độ */}
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-paper-stone">
          <div
            className="h-full bg-accent-teal transition-[width] duration-300 ease-[var(--ease-paper-out)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-ink-secondary">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-accent-teal" /> Đã tô
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] border-2 border-ink-primary bg-paper-sheet" /> Đang
          xem
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] border border-status-warn bg-status-warn-tint" /> Xem lại
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-paper-stone" /> Chưa tô
        </span>
      </div>

      {flaggedIndices.length > 0 || unansweredIndices.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          {flaggedIndices.length > 0 ? (
            <button
              type="button"
              onClick={() => jumpNextInList(flaggedIndices)}
              className="w-full rounded border border-status-warn/40 bg-status-warn-tint px-2.5 py-1.5 text-xs font-semibold text-status-warn transition-colors hover:bg-status-warn hover:text-on-accent cursor-pointer"
            >
              Xem lại tiếp theo ({flaggedIndices.length})
            </button>
          ) : null}
          {unansweredIndices.length > 0 ? (
            <button
              type="button"
              onClick={() => jumpNextInList(unansweredIndices)}
              className="w-full rounded border border-accent-teal/30 bg-accent-teal-tint px-2.5 py-1.5 text-xs font-semibold text-accent-teal transition-colors hover:bg-accent-teal hover:text-on-accent cursor-pointer"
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

          let cls = "bg-paper-stone text-ink-secondary border border-transparent";
          if (isFlagged) {
            cls = "bg-status-warn-tint text-status-warn border border-status-warn";
          } else if (isDone) {
            cls = "bg-accent-teal text-on-accent border border-accent-teal";
          }
          if (isCurrent) {
            cls += " ring-2 ring-ink-primary ring-offset-1";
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

      <div className="border-t border-paper-rule pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
          <Keyboard className="h-3.5 w-3.5 text-accent-teal" />
          Phím tắt nhanh
        </div>
        <div className="mt-2 space-y-1.5 text-[11px] text-ink-secondary">
          <div className="flex items-center justify-between gap-2">
            <span>Chọn / bỏ đáp án</span>
            <kbd className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
              1–9
            </kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Câu trước / sau</span>
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
                ←
              </kbd>
              <kbd className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
                →
              </kbd>
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Đánh dấu xem lại</span>
            <kbd className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
              F
            </kbd>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper-canvas">
      {exam.isPreview ? (
        <div className="border-b border-paper-rule bg-status-warn-tint px-4 py-2 text-xs text-status-warn">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Chế độ Thi thử (Giảng viên):</strong> Kết quả lượt làm này không tính vào
              thống kê lớp hay file CSV.
            </span>
            {exam.assignmentId ? (
              <Link
                href={`/teacher/assignments/${exam.assignmentId}`}
                className="font-semibold underline hover:opacity-80"
              >
                Quay lại sổ chấm
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* Sticky Header tối giản chống nhiễu */}
      <header className="sticky top-0 z-40 border-b border-paper-rule bg-paper-sheet/95 backdrop-blur-[2px]">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <GradaWordmark href="/student" />
            <span className="hidden h-4 w-px bg-paper-rule sm:inline-block" />
            <span className="hidden truncate text-sm font-medium text-ink-primary sm:inline">
              {exam.assignmentTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span
              title={
                saveStatus === "offline"
                  ? "Mất mạng — đã lưu tạm trên máy"
                  : saveStatus === "saving"
                    ? "Đang lưu..."
                    : lastSavedText
                      ? `Đã lưu lúc ${lastSavedText}`
                      : "Đã đồng bộ"
              }
              className="inline-flex items-center text-xs sm:hidden"
            >
              {saveStatus === "offline" ? (
                <WifiOff className="h-4 w-4 text-status-warn" />
              ) : saveStatus === "saving" ? (
                <span className="h-2 w-2 animate-pulse rounded-full bg-ink-secondary" />
              ) : (
                <Check className="h-4 w-4 text-status-save" />
              )}
            </span>

            <span className="hidden items-center gap-1.5 text-xs sm:inline-flex">
              {saveStatus === "offline" ? (
                <span className="inline-flex items-center gap-1 text-status-warn">
                  <WifiOff className="h-3.5 w-3.5" />
                  Mất mạng — đã lưu tạm trên máy
                </span>
              ) : saveStatus === "saving" ? (
                <span className="text-ink-secondary">Đang lưu...</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-status-save">
                  <Check className="h-3.5 w-3.5" />
                  {lastSavedText ? `Đã lưu lúc ${lastSavedText}` : "Đã đồng bộ"}
                </span>
              )}
            </span>

            <ThemeToggle variant="icon" />

            <div
              className={`font-mono-num inline-flex items-center gap-1 rounded border px-2.5 py-1 text-sm font-semibold transition-colors duration-200 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-base ${
                isLowTime
                  ? "animate-low-time border-accent-red bg-accent-red-tint text-accent-red"
                  : "border-paper-rule bg-paper-stone text-ink-primary"
              }`}
            >
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {formatSeconds(remainingSec)}
            </div>

            <Button size="sm" onClick={() => setSubmitOpen(true)}>
              Nộp bài
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-3 py-4 pb-24 sm:px-4 sm:py-6 lg:grid-cols-12 lg:pb-6">
        {/* Cột trái: Tờ giấy thi */}
        <section className="space-y-4 lg:col-span-8">
          {/* Thanh chọn chế độ hiển thị Danh sách / Từng câu */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-paper-rule bg-paper-sheet px-3.5 py-2.5">
            <span className="text-xs font-medium text-ink-secondary">
              Hiển thị đề thi{" "}
              <span className="font-mono-num text-accent-teal">
                ({answeredCount}/{exam.questions.length} đã làm)
              </span>
            </span>
            <div className="inline-flex rounded border border-paper-rule bg-paper-stone p-0.5">
              <button
                type="button"
                onClick={() => changeViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-paper-sheet text-accent-teal shadow-xs"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" />
                Danh sách
              </button>
              <button
                type="button"
                onClick={() => changeViewMode("single")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === "single"
                    ? "bg-paper-sheet text-accent-teal shadow-xs"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                Từng câu
              </button>
            </div>
          </div>

          {viewMode === "list" ? (
            <div className="space-y-4">
              {exam.questions.map((q, qIdx) => {
                const qDraft = drafts[q.id] ?? {
                  selectedChoiceIds: [],
                  essayText: "",
                  flagged: false,
                };
                const isFocused = qIdx === currentIdx;
                return (
                  <div
                    key={q.id}
                    id={`exam-q-${qIdx}`}
                    onClick={() => setCurrentIdx(qIdx)}
                    className={`overflow-hidden rounded border bg-paper-sheet p-4 transition-colors sm:p-6 ${
                      isFocused ? "border-accent-teal/50" : "border-paper-rule"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-rule pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-sm font-semibold text-accent-teal">
                          Câu {qIdx + 1} / {exam.questions.length}
                        </span>
                        <span className="rounded border border-paper-rule bg-paper-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                          {questionTypeLabel(q.type)}
                        </span>
                        <span className="font-mono-num text-xs text-ink-secondary">
                          ({q.points} điểm)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentIdx(qIdx);
                          updateAnswer(q.id, { flagged: !qDraft.flagged }, { immediate: true });
                        }}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          qDraft.flagged
                            ? "border-status-warn bg-status-warn-tint text-status-warn"
                            : "border-paper-rule bg-paper-canvas text-ink-secondary hover:border-paper-strong hover:text-ink-primary"
                        }`}
                      >
                        <Flag className="h-3 w-3" />
                        <span>{qDraft.flagged ? "Đã đánh dấu" : "Xem lại"}</span>
                      </button>
                    </div>

                    <div className="mt-4 max-w-[72ch]">
                      <MathContent html={q.contentHtml} className="text-base leading-[1.65]" />
                    </div>

                    <div className="mt-5 space-y-2.5">
                      {q.type === "ESSAY" ? (
                        <textarea
                          rows={6}
                          value={qDraft.essayText}
                          onFocus={() => setCurrentIdx(qIdx)}
                          onChange={(e) =>
                            updateAnswer(q.id, { essayText: e.target.value })
                          }
                          placeholder="Trình bày câu trả lời tự luận của bạn tại đây..."
                          className="w-full rounded border border-paper-rule bg-paper-canvas p-3.5 text-sm leading-relaxed text-ink-primary transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
                        />
                      ) : (
                        q.choices.map((choice, cIdx) => {
                          const selected = qDraft.selectedChoiceIds.includes(choice.id);
                          const letter = String.fromCharCode(65 + cIdx);
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              onClick={() => {
                                setCurrentIdx(qIdx);
                                if (q.type === "MULTIPLE_CHOICE") {
                                  const nextIds = selected
                                    ? qDraft.selectedChoiceIds.filter((id) => id !== choice.id)
                                    : [...qDraft.selectedChoiceIds, choice.id];
                                  updateAnswer(q.id, { selectedChoiceIds: nextIds });
                                } else {
                                  updateAnswer(q.id, { selectedChoiceIds: [choice.id] });
                                }
                              }}
                              className={`flex min-h-[50px] w-full items-start gap-3 rounded border p-3.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.995] cursor-pointer sm:p-4 ${
                                selected
                                  ? "border-accent-teal bg-accent-teal-tint"
                                  : "border-paper-rule bg-paper-sheet hover:border-paper-strong"
                              }`}
                            >
                              <span
                                className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold transition-colors duration-150 ${
                                  selected
                                    ? "border-accent-teal bg-accent-teal text-on-accent"
                                    : "border-paper-strong bg-paper-canvas text-ink-secondary"
                                }`}
                              >
                                {letter}
                              </span>
                              <MathContent
                                html={choice.content}
                                className="flex-1 text-sm leading-relaxed"
                              />
                              {cIdx < 9 && isFocused ? (
                                <kbd
                                  title={`Phím tắt ${cIdx + 1}`}
                                  className={`font-mono-num mt-0.5 hidden h-5 min-w-5 shrink-0 items-center justify-center rounded border px-1 text-[11px] font-semibold sm:inline-flex ${
                                    selected
                                      ? "border-accent-teal/30 bg-accent-teal/10 text-accent-teal"
                                      : "border-paper-rule bg-paper-canvas text-ink-secondary"
                                  }`}
                                >
                                  {cIdx + 1}
                                </kbd>
                              ) : null}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded border border-paper-rule bg-paper-sheet p-4 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={currentQuestion.id}
                initial={{ opacity: 0, x: navDir * 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: navDir * -10 }}
                transition={{ duration: 0.18, ease: EASE_PAPER_OUT }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-rule pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-sm font-semibold text-accent-teal">
                      Câu {currentIdx + 1} / {exam.questions.length}
                    </span>
                    <span className="rounded border border-paper-rule bg-paper-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                      {questionTypeLabel(currentQuestion.type)}
                    </span>
                  </div>
                  <span className="font-mono-num text-xs text-ink-secondary">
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
                      className="w-full rounded border border-paper-rule bg-paper-canvas p-4 text-sm leading-relaxed text-ink-primary transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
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
                          className={`flex min-h-[52px] w-full items-start gap-3 rounded border p-3.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.995] cursor-pointer sm:p-4 ${
                            selected
                              ? "border-accent-teal bg-accent-teal-tint"
                              : "border-paper-rule bg-paper-sheet hover:border-paper-strong"
                          }`}
                        >
                          <m.span
                            animate={selected ? { scale: [0.86, 1.05, 1] } : { scale: 1 }}
                            transition={{ duration: 0.18, ease: EASE_PAPER_OUT }}
                            className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold transition-colors duration-150 ${
                              selected
                                ? "border-accent-teal bg-accent-teal text-on-accent"
                                : "border-paper-strong bg-paper-canvas text-ink-secondary"
                            }`}
                          >
                            {letter}
                          </m.span>
                          <MathContent
                            html={choice.content}
                            className="flex-1 text-sm leading-relaxed"
                          />
                          {cIdx < 9 ? (
                            <kbd
                              title={`Phím tắt ${cIdx + 1}`}
                              className={`font-mono-num mt-0.5 hidden h-5 min-w-5 shrink-0 items-center justify-center rounded border px-1 text-[11px] font-semibold sm:inline-flex ${
                                selected
                                  ? "border-accent-teal/30 bg-accent-teal/10 text-accent-teal"
                                  : "border-paper-rule bg-paper-canvas text-ink-secondary"
                              }`}
                            >
                              {cIdx + 1}
                            </kbd>
                          ) : null}
                        </button>
                      );
                    })
                  )}
                </div>
              </m.div>
            </AnimatePresence>

            <div className="mt-8 hidden flex-wrap items-center justify-between gap-3 border-t border-paper-rule pt-5 lg:flex">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const nextFlag = !currentDraft.flagged;
                  updateAnswer(currentQuestion.id, { flagged: nextFlag }, { immediate: true });
                }}
                className={
                  currentDraft.flagged ? "border-status-warn bg-status-warn-tint text-status-warn" : ""
                }
              >
                <Flag className="h-3.5 w-3.5" />
                {currentDraft.flagged ? "Bỏ đánh dấu" : "Đánh dấu xem lại"}
                <kbd className="font-mono-num ml-1 hidden rounded border border-current/25 px-1 text-[10px] opacity-75 sm:inline-block">
                  F
                </kbd>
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
                  <kbd className="font-mono-num ml-1 hidden rounded border border-paper-strong bg-paper-canvas px-1 text-[10px] text-ink-secondary sm:inline-block">
                    ←
                  </kbd>
                </Button>
                <Button
                  size="sm"
                  disabled={currentIdx === exam.questions.length - 1}
                  onClick={() => navigateTo(currentIdx + 1)}
                >
                  Câu sau
                  <kbd className="font-mono-num ml-1 hidden rounded border border-paper-sheet/30 bg-paper-sheet/15 px-1 text-[10px] text-on-accent sm:inline-block">
                    →
                  </kbd>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          )}
        </section>

        {/* Cột phải: Phiếu OMR trên desktop */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto">{omrPanel}</div>
        </aside>
      </main>

      {/* Thanh điều khiển cố định dưới cùng cho Mobile */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-paper-rule bg-paper-sheet/95 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] lg:hidden">
        {viewMode === "list" ? (
          <div className="mx-auto grid max-w-lg grid-cols-3 gap-1.5">
            {unansweredIndices.length > 0 ? (
              <button
                type="button"
                onClick={() => jumpNextInList(unansweredIndices)}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-paper-rule bg-paper-canvas px-2 text-xs font-medium text-ink-primary cursor-pointer"
              >
                <span>Chưa làm ({unansweredIndices.length})</span>
              </button>
            ) : flaggedIndices.length > 0 ? (
              <button
                type="button"
                onClick={() => jumpNextInList(flaggedIndices)}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-status-warn bg-status-warn-tint px-2 text-xs font-medium text-status-warn cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5 shrink-0" />
                <span>Xem lại ({flaggedIndices.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSubmitOpen(true)}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-accent-teal bg-accent-teal px-2 text-xs font-semibold text-on-accent cursor-pointer"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>Đã đủ — Nộp</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOmrOpen(true)}
              className="font-mono-num flex min-h-[44px] items-center justify-center gap-1 rounded border border-accent-teal/30 bg-accent-teal-tint px-2 text-xs font-semibold text-accent-teal cursor-pointer"
            >
              <ListChecks className="h-3.5 w-3.5 shrink-0" />
              <span>
                OMR {answeredCount}/{exam.questions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => changeViewMode("single")}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-paper-rule bg-paper-canvas px-2 text-xs font-medium text-ink-primary cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 shrink-0" />
              <span>Từng câu</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto grid max-w-lg grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => navigateTo(currentIdx - 1)}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-paper-rule bg-paper-canvas px-2 text-xs font-medium text-ink-primary disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const nextFlag = !currentDraft.flagged;
                updateAnswer(currentQuestion.id, { flagged: nextFlag }, { immediate: true });
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1 rounded border px-2 text-xs font-medium cursor-pointer ${
                currentDraft.flagged
                  ? "border-status-warn bg-status-warn-tint text-status-warn"
                  : "border-paper-rule bg-paper-canvas text-ink-primary"
              }`}
            >
              <Flag className="h-3.5 w-3.5 shrink-0" />
              <span>{currentDraft.flagged ? "Bỏ dấu" : "Xem lại"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileOmrOpen(true)}
              className="font-mono-num flex min-h-[44px] items-center justify-center gap-1 rounded border border-accent-teal/30 bg-accent-teal-tint px-2 text-xs font-semibold text-accent-teal cursor-pointer"
            >
              <ListChecks className="h-3.5 w-3.5 shrink-0" />
              <span>
                {answeredCount}/{exam.questions.length}
              </span>
            </button>
            <button
              type="button"
              disabled={currentIdx === exam.questions.length - 1}
              onClick={() => navigateTo(currentIdx + 1)}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-accent-teal bg-accent-teal px-2 text-xs font-medium text-on-accent disabled:opacity-40 cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        )}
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
        onClose={() => {
          if (submitting) return;
          setSubmitOpen(false);
          setSubmitError(null);
        }}
        title="Xác nhận nộp bài"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={() => {
                setSubmitOpen(false);
                setSubmitError(null);
              }}
            >
              Làm tiếp
            </Button>
            <Button disabled={submitting} onClick={() => void handleSubmit(false)}>
              {submitPhase === "syncing"
                ? "Đang đồng bộ đáp án..."
                : submitPhase === "grading"
                  ? "Đang chấm bài..."
                  : submitPhase === "redirecting"
                    ? "Đang mở kết quả..."
                    : "Xác nhận nộp bài"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-ink-primary">
            Bạn đã trả lời{" "}
            <strong className="font-mono-num text-accent-teal">
              {answeredCount}/{exam.questions.length}
            </strong>{" "}
            câu hỏi.
            {answeredCount < exam.questions.length
              ? " Vẫn còn câu chưa trả lời, bạn có chắc chắn muốn nộp bài không?"
              : " Bạn đã hoàn thành tất cả câu hỏi."}
          </p>
          {submitError ? (
            <div className="rounded border border-accent-red bg-accent-red-tint px-3 py-2 text-xs text-accent-red">
              {submitError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
