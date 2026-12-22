"use client";

import * as React from "react";
import Link from "next/link";
import { PenLine, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { VisualQuestionCard } from "@/features/exams/VisualQuestionCard";
import { createDraftId, validateDraftQuestion, type DraftQuestion } from "@/lib/exam-parser";

type ChoiceItem = {
  id?: string;
  content: string;
  isCorrect: boolean;
};

export type QuestionItem = {
  id: string;
  type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "ESSAY";
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  contentHtml: string;
  explanation: string | null;
  tags: string[];
  choices: ChoiceItem[];
};

const TYPE_LABELS: Record<QuestionItem["type"], string> = {
  SINGLE_CHOICE: "1 đáp án",
  MULTIPLE_CHOICE: "Nhiều đáp án",
  TRUE_FALSE: "Đúng / Sai",
  ESSAY: "Tự luận",
};

const DIFF_LABELS: Record<QuestionItem["difficulty"], string> = {
  EASY: "Dễ",
  MEDIUM: "Trung bình",
  HARD: "Khó",
};

export function QuestionBankClient({
  selectable = false,
  selectedIds = [],
  onToggleSelect,
}: {
  selectable?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (q: QuestionItem) => void;
}) {
  const [questions, setQuestions] = React.useState<QuestionItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [diffFilter, setDiffFilter] = React.useState("");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [draftQuestion, setDraftQuestion] = React.useState<DraftQuestion>(() => ({
    clientId: createDraftId("bank"),
    type: "SINGLE_CHOICE",
    topic: "Tổng hợp",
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
  }));
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const creatingRef = React.useRef(false);
  const deletingRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (typeFilter) params.set("type", typeFilter);
      if (diffFilter) params.set("difficulty", diffFilter);
      const res = await fetch(`/api/v1/questions?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được ngân hàng câu hỏi.");
        return;
      }
      setQuestions(data.questions ?? []);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, diffFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  const resetDraftQuestion = () => {
    setDraftQuestion({
      clientId: createDraftId("bank"),
      type: "SINGLE_CHOICE",
      topic: "Tổng hợp",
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
    });
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const warnings = validateDraftQuestion(draftQuestion);
    if (warnings.length > 0) {
      setDraftQuestion((prev) => ({ ...prev, warnings }));
      setFormError(warnings.join(" "));
      return;
    }

    if (creatingRef.current) return;
    creatingRef.current = true;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: draftQuestion.type,
          topic: draftQuestion.topic.trim() || "Tổng hợp",
          difficulty: draftQuestion.difficulty,
          contentHtml: draftQuestion.contentHtml,
          explanation: draftQuestion.explanation || undefined,
          tags: [],
          choices:
            draftQuestion.type === "ESSAY"
              ? []
              : draftQuestion.choices.map((c) => ({
                  content: c.content,
                  isCorrect: c.isCorrect,
                })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error?.message || "Không thể lưu câu hỏi.");
        return;
      }
      setModalOpen(false);
      resetDraftQuestion();
      load();
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      creatingRef.current = false;
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/questions/${id}`, { method: "DELETE" });
      if (res.ok) await load();
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-paper-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
            Ngân hàng câu hỏi
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Hỗ trợ công thức toán KaTeX (<code className="font-mono-num">$x^2$</code>) và 4 dạng câu
            hỏi chuẩn.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!selectable ? (
            <Link
              href="/teacher/exams/new"
              className="inline-flex h-10 items-center justify-center gap-2 rounded border border-paper-strong bg-paper-sheet px-3.5 text-sm font-medium text-ink-primary hover:bg-paper-stone"
            >
              <PenLine className="h-4 w-4" />
              Soạn đề trực quan →
            </Link>
          ) : null}
          <Button
            onClick={() => {
              resetDraftQuestion();
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Soạn câu hỏi trực quan
          </Button>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="grid grid-cols-1 gap-3 rounded border border-paper-rule bg-paper-sheet p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Tìm nội dung hoặc chủ đề..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded border border-paper-rule bg-paper-canvas pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded border border-paper-rule bg-paper-sheet px-3 text-sm text-ink-primary"
        >
          <option value="">Tất cả loại câu</option>
          <option value="SINGLE_CHOICE">1 đáp án</option>
          <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
          <option value="TRUE_FALSE">Đúng / Sai</option>
          <option value="ESSAY">Tự luận</option>
        </select>
        <select
          value={diffFilter}
          onChange={(e) => setDiffFilter(e.target.value)}
          className="h-10 rounded border border-paper-rule bg-paper-sheet px-3 text-sm text-ink-primary"
        >
          <option value="">Tất cả độ khó</option>
          <option value="EASY">Dễ</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="HARD">Khó</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : questions.length === 0 ? (
        <EmptyState
          title="Chưa có câu hỏi phù hợp"
          description="Thêm câu hỏi mới hoặc xóa bộ lọc hiện tại để xem toàn bộ ngân hàng."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Thêm câu hỏi đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-paper-rule rounded border border-paper-rule bg-paper-sheet">
          {questions.map((q) => {
            const isSelected = selectedIds.includes(q.id);
            return (
              <div key={q.id} className="flex items-start gap-3 p-4 hover:bg-paper-canvas/60">
                {selectable && onToggleSelect ? (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(q)}
                    aria-label="Chọn câu hỏi đưa vào đề"
                    className="mt-1 h-4 w-4 rounded border-paper-strong accent-accent-teal"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded border border-paper-rule bg-paper-stone px-2 py-0.5 font-medium text-ink-primary">
                      {TYPE_LABELS[q.type]}
                    </span>
                    <span className="rounded bg-accent-teal-tint px-2 py-0.5 font-medium text-accent-teal">
                      {DIFF_LABELS[q.difficulty]}
                    </span>
                    <span className="text-ink-secondary">{q.topic}</span>
                  </div>
                  <MathContent html={q.contentHtml} className="text-sm leading-relaxed" />
                </div>
                {!selectable ? (
                  <button
                    type="button"
                    title="Xóa câu hỏi"
                    disabled={deletingId === q.id}
                    onClick={() => handleDelete(q.id)}
                    className="rounded p-1.5 text-ink-secondary hover:bg-accent-red-tint hover:text-accent-red disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Soạn câu hỏi trực quan">
        <form onSubmit={handleCreate} className="max-h-[78vh] space-y-4 overflow-y-auto pr-1">
          <VisualQuestionCard
            question={draftQuestion}
            index={0}
            total={1}
            showReorder={false}
            showPoints={false}
            showTopicAndDifficulty
            onChange={(next) => setDraftQuestion(next)}
          />

          {formError ? <p className="text-xs text-accent-red">{formError}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu vào Ngân hàng"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
