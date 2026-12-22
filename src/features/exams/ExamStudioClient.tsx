"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  FileText,
  FileUp,
  FolderPlus,
  PenLine,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  choiceToEditableText,
  createDraftId,
  serializeDraftToText,
  validateDraftQuestion,
  type DraftQuestion,
} from "@/lib/exam-parser";
import { QuestionBankClient, type QuestionItem } from "@/features/questions/QuestionBankClient";
import { DocxUploadPane } from "@/features/exams/DocxUploadPane";
import { QuickPointModal } from "@/features/exams/QuickPointModal";
import { TextExamEditor } from "@/features/exams/TextExamEditor";
import { VisualQuestionCard } from "@/features/exams/VisualQuestionCard";

type StudioMode = "visual" | "text" | "docx";

function createBlankQuestion(topic = "Tổng hợp"): DraftQuestion {
  const q: DraftQuestion = {
    clientId: createDraftId("q"),
    type: "SINGLE_CHOICE",
    topic,
    difficulty: "MEDIUM",
    contentHtml: "",
    explanation: "",
    points: 1,
    choices: [
      { id: createDraftId("c"), content: "", isCorrect: true },
      { id: createDraftId("c"), content: "", isCorrect: false },
      { id: createDraftId("c"), content: "", isCorrect: false },
      { id: createDraftId("c"), content: "", isCorrect: false },
    ],
    warnings: [],
  };
  q.warnings = validateDraftQuestion(q);
  return q;
}

function ExamStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editExamId = searchParams.get("edit");
  const initialModeParam = searchParams.get("mode");
  const initialMode: StudioMode =
    initialModeParam === "docx" || initialModeParam === "text" ? initialModeParam : "visual";

  const [mode, setMode] = React.useState<StudioMode>(initialMode);
  const [title, setTitle] = React.useState("");
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [shuffleChoices, setShuffleChoices] = React.useState(true);
  const [questions, setQuestions] = React.useState<DraftQuestion[]>(() => [createBlankQuestion()]);
  const [textSeed, setTextSeed] = React.useState("");
  const [importBanner, setImportBanner] = React.useState<string | null>(null);
  const [bankModalOpen, setBankModalOpen] = React.useState(false);
  const [quickPointOpen, setQuickPointOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [loadingEdit, setLoadingEdit] = React.useState(Boolean(editExamId));
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [filterMode, setFilterMode] = React.useState<"all" | "warnings">("all");
  const savingRef = React.useRef(false);
  const [highlightedClientId, setHighlightedClientId] = React.useState<string | null>(null);
  const warningCursorRef = React.useRef<number>(-1);
  const highlightTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (!editExamId) return;
    let active = true;
    setLoadingEdit(true);
    fetch(`/api/v1/exams/${editExamId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.exam) return;
        const ex = data.exam as {
          title: string;
          shuffleQuestions: boolean;
          shuffleChoices: boolean;
          questions: Array<{
            points: number;
            question: {
              id: string;
              type: DraftQuestion["type"];
              topic: string;
              difficulty: DraftQuestion["difficulty"];
              contentHtml: string;
              explanation: string | null;
              choices: Array<{ id: string; content: string; isCorrect: boolean }>;
            };
          }>;
        };
        setTitle(ex.title);
        setShuffleQuestions(ex.shuffleQuestions);
        setShuffleChoices(ex.shuffleChoices);
        const mapped: DraftQuestion[] = ex.questions.map((eq) => {
          const item: DraftQuestion = {
            clientId: createDraftId("q"),
            questionId: eq.question.id,
            type: eq.question.type,
            topic: eq.question.topic,
            difficulty: eq.question.difficulty,
            contentHtml: eq.question.contentHtml,
            explanation: eq.question.explanation ?? "",
            points: eq.points,
            choices: eq.question.choices.map((c) => ({
              id: c.id,
              content: /<img\b/i.test(c.content) ? c.content : choiceToEditableText(c.content),
              isCorrect: c.isCorrect,
            })),
            warnings: [],
          };
          item.warnings = validateDraftQuestion(item);
          return item;
        });
        if (mapped.length > 0) {
          setQuestions(mapped);
          setTextSeed(serializeDraftToText(mapped));
        }
      })
      .catch(() => {
        if (active) setSaveError("Không tải được dữ liệu đề thi để chỉnh sửa.");
      })
      .finally(() => {
        if (active) setLoadingEdit(false);
      });
    return () => {
      active = false;
    };
  }, [editExamId]);

  const totalPoints = questions.reduce((acc, q) => acc + (Number(q.points) || 0), 0);
  const warningQuestions = questions.filter((q) => q.warnings.length > 0);
  const invalidCount = warningQuestions.length;

  const jumpToQuestion = React.useCallback((clientId: string) => {
    setFilterMode("all");
    setHighlightedClientId(clientId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedClientId(null), 1400);
    requestAnimationFrame(() => {
      document
        .getElementById(`studio-q-${clientId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  const jumpToNextWarning = React.useCallback(() => {
    if (warningQuestions.length === 0) return;
    warningCursorRef.current = (warningCursorRef.current + 1) % warningQuestions.length;
    const target = warningQuestions[warningCursorRef.current];
    if (target) jumpToQuestion(target.clientId);
  }, [warningQuestions, jumpToQuestion]);

  const handleSwitchMode = (nextMode: StudioMode) => {
    if (nextMode === "text" && questions.some((q) => q.contentHtml.trim())) {
      setTextSeed(serializeDraftToText(questions));
    }
    setMode(nextMode);
  };

  const handleDocxImported = (data: {
    suggestedTitle: string;
    questions: DraftQuestion[];
    globalWarnings: string[];
  }) => {
    if (!title.trim() && data.suggestedTitle) {
      setTitle(data.suggestedTitle);
    }
    if (data.questions.length > 0) {
      setQuestions(data.questions);
      const warnCount = data.questions.filter((q) => q.warnings.length > 0).length;
      setImportBanner(
        `Đã nhận diện ${data.questions.length} câu hỏi từ file Word.${
          warnCount > 0 ? ` Có ${warnCount} câu cần bạn rà soát lại.` : ""
        }${data.globalWarnings.length > 0 ? ` (${data.globalWarnings.join(" ")})` : ""}`
      );
      setMode("visual");
    } else {
      setImportBanner(
        data.globalWarnings.join(" ") || "Không tìm thấy câu hỏi hợp lệ trong tệp .docx."
      );
    }
  };

  const handleTextApplied = (parsedQuestions: DraftQuestion[]) => {
    setQuestions(parsedQuestions);
    setImportBanner(`Đã chuyển ${parsedQuestions.length} câu hỏi sang chế độ Soạn trực quan.`);
    setMode("visual");
  };

  const handleToggleFromBank = (q: QuestionItem) => {
    setQuestions((prev) => {
      const exists = prev.some((item) => item.questionId === q.id);
      if (exists) {
        return prev.filter((item) => item.questionId !== q.id);
      }
      const next: DraftQuestion = {
        clientId: createDraftId("q"),
        questionId: q.id,
        type: q.type,
        topic: q.topic,
        difficulty: q.difficulty,
        contentHtml: q.contentHtml,
        explanation: q.explanation ?? "",
        points: 1,
        choices: q.choices.map((c) => ({
          id: c.id ?? createDraftId("c"),
          content: c.content,
          isCorrect: c.isCorrect,
        })),
        warnings: [],
      };
      next.warnings = validateDraftQuestion(next);
      // Remove initial empty placeholder if user hasn't typed anything yet
      const cleaned =
        prev.length === 1 && !prev[0].questionId && !prev[0].contentHtml.trim() ? [] : prev;
      return [...cleaned, next];
    });
  };

  const handleSave = async (publishNow: boolean, overrideQuestions?: DraftQuestion[]) => {
    setSaveError(null);
    const sourceQuestions = overrideQuestions ?? questions;
    if (overrideQuestions) {
      setQuestions(overrideQuestions);
    }

    if (title.trim().length < 2) {
      setSaveError("Vui lòng nhập tên đề thi (tối thiểu 2 ký tự).");
      return;
    }
    if (sourceQuestions.length === 0) {
      setSaveError("Đề thi cần ít nhất 1 câu hỏi.");
      return;
    }

    const withWarnings = sourceQuestions.map((q) => ({
      ...q,
      warnings: validateDraftQuestion(q),
    }));
    const badIndex = withWarnings.findIndex((q) => q.warnings.length > 0);
    if (badIndex >= 0) {
      setQuestions(withWarnings);
      setMode("visual");
      setSaveError(
        `Câu ${badIndex + 1} chưa hợp lệ: ${withWarnings[badIndex].warnings.join(" ")}`
      );
      jumpToQuestion(withWarnings[badIndex].clientId);
      return;
    }

    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    let navigating = false;
    try {
      const endpoint = editExamId ? `/api/v1/exams/${editExamId}` : "/api/v1/exams/compose";
      const method = editExamId ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          shuffleQuestions,
          shuffleChoices,
          publishNow,
          questions: withWarnings.map((q) =>
            q.questionId
              ? {
                  questionId: q.questionId,
                  type: q.type,
                  topic: q.topic || title.trim(),
                  difficulty: q.difficulty,
                  contentHtml: q.contentHtml,
                  explanation: q.explanation || undefined,
                  points: Number(q.points) || 1,
                  choices: q.choices.map((c) => ({
                    content: c.content,
                    isCorrect: c.isCorrect,
                  })),
                }
              : {
                  type: q.type,
                  topic: q.topic || title.trim(),
                  difficulty: q.difficulty,
                  contentHtml: q.contentHtml,
                  explanation: q.explanation || undefined,
                  points: Number(q.points) || 1,
                  choices:
                    q.type === "ESSAY"
                      ? []
                      : q.choices.map((c) => ({
                          content: c.content,
                          isCorrect: c.isCorrect,
                        })),
                }
          ),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data?.error?.message || "Không thể lưu đề thi.");
        return;
      }
      navigating = true;
      const savedExamId = data?.exam?.id ?? editExamId;
      router.push(publishNow && savedExamId ? `/teacher/exams?share=${savedExamId}` : "/teacher/exams");
      router.refresh();
    } catch {
      setSaveError("Lỗi kết nối máy chủ khi lưu đề thi.");
    } finally {
      if (!navigating) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-paper-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/teacher/exams"
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent-teal"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại Kho đề thi
          </Link>
          <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
            {editExamId ? "Chỉnh sửa Đề thi nháp" : "Studio Soạn Đề Thi"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Hỗ trợ nhập từ file Word (.docx), tự soạn nhanh bằng văn bản, hoặc soạn trực quan trên giấy thi.
          </p>
        </div>
      </div>

      {/* 3 Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-paper-rule pb-3">
        {(
          [
            { id: "visual", label: "Soạn trực quan", icon: PenLine },
            { id: "text", label: "Tự soạn (Trình soạn thảo)", icon: FileText },
            { id: "docx", label: "Tải file Word (.docx)", icon: FileUp },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSwitchMode(tab.id)}
              className={`inline-flex items-center gap-2 rounded border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "border-accent-teal bg-accent-teal text-on-accent"
                  : "border-paper-rule bg-paper-sheet text-ink-secondary hover:bg-paper-stone hover:text-ink-primary"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {importBanner ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-accent-teal/30 bg-accent-teal-tint px-4 py-2.5 text-xs text-accent-teal">
          <span>{importBanner}</span>
          <div className="flex items-center gap-3">
            {invalidCount > 0 ? (
              <button
                type="button"
                onClick={jumpToNextWarning}
                className="rounded border border-accent-red/40 bg-accent-red-tint px-2.5 py-1 font-semibold text-accent-red hover:bg-accent-red hover:text-on-accent transition-colors cursor-pointer"
              >
                Đi tới câu cần rà soát →
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setImportBanner(null)}
              className="font-semibold hover:underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      ) : null}

      {loadingEdit ? (
        <div className="rounded border border-paper-rule bg-paper-sheet p-8 text-center text-sm text-ink-secondary">
          Đang tải dữ liệu đề thi...
        </div>
      ) : mode === "docx" ? (
        <DocxUploadPane onImported={handleDocxImported} />
      ) : mode === "text" ? (
        <div className="space-y-3">
          {saveError ? (
            <div
              role="alert"
              className="rounded border border-accent-red/40 bg-accent-red-tint px-4 py-2.5 text-xs text-accent-red"
            >
              {saveError}
            </div>
          ) : null}
          <TextExamEditor
            initialText={textSeed}
            defaultTopic={title.trim() || "Tổng hợp"}
            title={title}
            onTitleChange={setTitle}
            saving={saving}
            onQuickSave={(qs, pub) => void handleSave(pub, qs)}
            onApplyToVisual={handleTextApplied}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Visual Question Cards */}
          <div className="space-y-4 lg:col-span-8">
            {questions
              .map((q, idx) => ({ q, idx }))
              .filter(({ q }) => filterMode === "all" || q.warnings.length > 0)
              .map(({ q, idx }) => (
                <VisualQuestionCard
                  key={q.clientId}
                  question={q}
                  index={idx}
                  total={questions.length}
                  highlighted={highlightedClientId === q.clientId}
                  onChange={(next) =>
                    setQuestions((prev) => prev.map((item, i) => (i === idx ? next : item)))
                  }
                  onMoveUp={() => {
                    if (idx === 0) return;
                    setQuestions((prev) => {
                      const copy = [...prev];
                      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                      return copy;
                    });
                  }}
                  onMoveDown={() => {
                    if (idx === questions.length - 1) return;
                    setQuestions((prev) => {
                      const copy = [...prev];
                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                      return copy;
                    });
                  }}
                  onDuplicate={() => {
                    const cloned: DraftQuestion = {
                      ...q,
                      clientId: createDraftId("q"),
                      questionId: undefined,
                      choices: q.choices.map((c) => ({ ...c, id: createDraftId("c") })),
                    };
                    setQuestions((prev) => [
                      ...prev.slice(0, idx + 1),
                      cloned,
                      ...prev.slice(idx + 1),
                    ]);
                  }}
                  onRemove={() => {
                    if (questions.length <= 1) return;
                    setQuestions((prev) => prev.filter((_, i) => i !== idx));
                  }}
                />
              ))}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setQuestions((prev) => [
                    ...prev,
                    createBlankQuestion(title.trim() || "Tổng hợp"),
                  ])
                }
              >
                <Plus className="h-4 w-4" />
                Thêm câu hỏi mới
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setBankModalOpen(true)}
              >
                <FolderPlus className="h-4 w-4" />
                Chèn từ Ngân hàng câu hỏi
              </Button>
            </div>
          </div>

          {/* Right: Sticky Control & OMR Navigator */}
          <aside className="lg:col-span-4">
            <div className="sticky top-6 flex max-h-[calc(100vh-3rem)] flex-col space-y-4 rounded border border-paper-rule bg-paper-sheet p-5">
              <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                Cấu hình tờ đề thi
              </h2>

              <Input
                label="Tên đề thi"
                placeholder="Ví dụ: Đề kiểm tra giữa kỳ — Toán 12"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <div className="space-y-2 border-y border-paper-rule py-3 text-sm">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-ink-primary">Trộn thứ tự câu hỏi</span>
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="h-4 w-4 accent-accent-teal"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-ink-primary">Trộn thứ tự đáp án</span>
                  <input
                    type="checkbox"
                    checked={shuffleChoices}
                    onChange={(e) => setShuffleChoices(e.target.checked)}
                    className="h-4 w-4 accent-accent-teal"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">
                    Mục lục câu hỏi ({questions.length} câu)
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickPointOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent-teal hover:underline cursor-pointer"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Chia điểm nhanh
                  </button>
                </div>

                <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
                  {questions.map((q, idx) => {
                    const hasWarn = q.warnings.length > 0;
                    return (
                      <button
                        key={q.clientId}
                        type="button"
                        onClick={() => jumpToQuestion(q.clientId)}
                        className={`font-mono-num h-8 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                          hasWarn
                            ? "border-accent-red bg-accent-red-tint text-accent-red"
                            : "border-accent-teal/40 bg-accent-teal-tint text-accent-teal hover:bg-accent-teal hover:text-on-accent"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {invalidCount > 0 ? (
                  <div className="mt-2 space-y-1.5 rounded border border-accent-red/30 bg-accent-red-tint p-2.5">
                    <button
                      type="button"
                      onClick={jumpToNextWarning}
                      className="w-full rounded bg-accent-red px-2.5 py-1.5 text-xs font-semibold text-on-accent hover:bg-accent-red-hover transition-colors cursor-pointer"
                    >
                      Đi tới câu cần rà soát tiếp theo ({invalidCount})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFilterMode((prev) => (prev === "warnings" ? "all" : "warnings"))
                      }
                      className="w-full rounded border border-accent-red/40 bg-paper-sheet px-2.5 py-1 text-[11px] font-medium text-accent-red hover:bg-accent-red-tint transition-colors cursor-pointer"
                    >
                      {filterMode === "warnings" ? "Hiện tất cả câu hỏi" : "Chỉ xem câu lỗi"}
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between border-t border-paper-rule pt-3">
                <div>
                  <p className="text-xs text-ink-secondary">Tổng điểm đề thi</p>
                  {invalidCount > 0 ? (
                    <p className="text-[11px] font-medium text-accent-red">
                      Còn {invalidCount} câu cần hoàn thiện
                    </p>
                  ) : null}
                </div>
                <span className="font-mono-num text-xl font-semibold text-accent-teal">
                  {totalPoints.toFixed(2)}
                </span>
              </div>

              {saveError ? (
                <div
                  role="alert"
                  className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red"
                >
                  {saveError}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                >
                  Lưu nháp
                </Button>
                <Button type="button" disabled={saving} onClick={() => handleSave(true)}>
                  <Sparkles className="h-4 w-4" />
                  {saving ? "Đang lưu..." : "Xuất bản đề"}
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}

      <Modal
        open={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
        title="Chọn câu hỏi từ Ngân hàng"
      >
        <div className="max-h-[75vh] overflow-y-auto pr-1">
          <QuestionBankClient
            selectable
            selectedIds={questions
              .map((q) => q.questionId)
              .filter((id): id is string => Boolean(id))}
            onToggleSelect={handleToggleFromBank}
          />
        </div>
      </Modal>

      <QuickPointModal
        open={quickPointOpen}
        onClose={() => setQuickPointOpen(false)}
        questions={questions}
        onApply={(next) => {
          setQuestions(next);
          setTextSeed(serializeDraftToText(next));
        }}
      />
    </div>
  );
}

export function ExamStudioClient() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded border border-paper-rule bg-paper-sheet p-8 text-center text-sm text-ink-secondary">
          Đang khởi tạo Studio soạn đề...
        </div>
      }
    >
      <ExamStudioInner />
    </React.Suspense>
  );
}
