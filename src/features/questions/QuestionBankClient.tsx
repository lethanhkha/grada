"use client";

import * as React from "react";
import { ImagePlus, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MathContent } from "@/components/ui/MathContent";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";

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
  const [qType, setQType] = React.useState<QuestionItem["type"]>("SINGLE_CHOICE");
  const [topic, setTopic] = React.useState("Vật lý đại cương");
  const [difficulty, setDifficulty] = React.useState<QuestionItem["difficulty"]>("MEDIUM");
  const [contentHtml, setContentHtml] = React.useState("");
  const [explanation, setExplanation] = React.useState("");
  const [choices, setChoices] = React.useState<ChoiceItem[]>([
    { content: "", isCorrect: true },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
  ]);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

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

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error?.message || "Tải ảnh thất bại.");
        return;
      }
      setContentHtml((prev) => `${prev}\n<p><img src="${data.asset.url}" alt="Hình minh họa" /></p>`);
    } catch {
      setFormError("Lỗi khi tải ảnh.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleTypeChange = (nextType: QuestionItem["type"]) => {
    setQType(nextType);
    if (nextType === "TRUE_FALSE") {
      setChoices([
        { content: "Đúng", isCorrect: true },
        { content: "Sai", isCorrect: false },
      ]);
    } else if (nextType === "ESSAY") {
      setChoices([]);
    } else if (choices.length < 2) {
      setChoices([
        { content: "", isCorrect: true },
        { content: "", isCorrect: false },
        { content: "", isCorrect: false },
        { content: "", isCorrect: false },
      ]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: qType,
          topic,
          difficulty,
          contentHtml,
          explanation: explanation || undefined,
          tags: [],
          choices: qType === "ESSAY" ? [] : choices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error?.message || "Không thể lưu câu hỏi.");
        return;
      }
      setModalOpen(false);
      setContentHtml("");
      setExplanation("");
      load();
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/questions/${id}`, { method: "DELETE" });
    if (res.ok) load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E4DDD0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">
            Ngân hàng câu hỏi
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Hỗ trợ công thức toán KaTeX (<code className="font-mono-num">$x^2$</code>) và 4 dạng câu
            hỏi chuẩn.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Thêm câu hỏi
        </Button>
      </div>

      {/* Bộ lọc */}
      <div className="grid grid-cols-1 gap-3 rounded border border-[#E4DDD0] bg-[#FFFDF9] p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8C857B]" />
          <input
            type="text"
            placeholder="Tìm nội dung hoặc chủ đề..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] pl-9 pr-3 text-sm text-[#1A1918] placeholder:text-[#8C857B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 text-sm text-[#1A1918]"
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
          className="h-10 rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 text-sm text-[#1A1918]"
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
        <div className="divide-y divide-[#E4DDD0] rounded border border-[#E4DDD0] bg-[#FFFDF9]">
          {questions.map((q) => {
            const isSelected = selectedIds.includes(q.id);
            return (
              <div key={q.id} className="flex items-start gap-3 p-4 hover:bg-[#FAF7F2]/60">
                {selectable && onToggleSelect ? (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(q)}
                    aria-label="Chọn câu hỏi đưa vào đề"
                    className="mt-1 h-4 w-4 rounded border-[#CFC6B6] accent-[#0F3D3E]"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded border border-[#E4DDD0] bg-[#F2ECE1] px-2 py-0.5 font-medium text-[#1A1918]">
                      {TYPE_LABELS[q.type]}
                    </span>
                    <span className="rounded bg-[#E6F0EF] px-2 py-0.5 font-medium text-[#0F3D3E]">
                      {DIFF_LABELS[q.difficulty]}
                    </span>
                    <span className="text-[#57534E]">{q.topic}</span>
                  </div>
                  <MathContent html={q.contentHtml} className="text-sm leading-relaxed" />
                </div>
                {!selectable ? (
                  <button
                    type="button"
                    title="Xóa câu hỏi"
                    onClick={() => handleDelete(q.id)}
                    className="rounded p-1.5 text-[#57534E] hover:bg-[#FDF0EE] hover:text-[#B9382C]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Thêm câu hỏi mới">
        <form onSubmit={handleCreate} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1A1918]">Loại câu hỏi</label>
              <select
                value={qType}
                onChange={(e) => handleTypeChange(e.target.value as QuestionItem["type"])}
                className="h-10 w-full rounded border border-[#E4DDD0] bg-[#FFFDF9] px-2.5 text-sm"
              >
                <option value="SINGLE_CHOICE">1 đáp án</option>
                <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
                <option value="TRUE_FALSE">Đúng / Sai</option>
                <option value="ESSAY">Tự luận</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1A1918]">Độ khó</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuestionItem["difficulty"])}
                className="h-10 w-full rounded border border-[#E4DDD0] bg-[#FFFDF9] px-2.5 text-sm"
              >
                <option value="EASY">Dễ</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="HARD">Khó</option>
              </select>
            </div>
          </div>

          <Input
            label="Chủ đề / Chương"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
          />

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-[#1A1918]">
                Nội dung câu hỏi (hỗ trợ $LaTeX$)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#0F3D3E] hover:underline">
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? "Đang tải..." : "Chèn ảnh"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={3}
              value={contentHtml}
              onChange={(e) => setContentHtml(e.target.value)}
              placeholder="Ví dụ: Tính chu kỳ con lắc đơn $T = 2\pi\sqrt{l/g}$..."
              required
              className="w-full rounded border border-[#E4DDD0] bg-[#FFFDF9] p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
            />
          </div>

          {qType !== "ESSAY" ? (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#1A1918]">Các phương án</span>
              {choices.map((c, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type={qType === "MULTIPLE_CHOICE" ? "checkbox" : "radio"}
                    name="correctChoice"
                    checked={c.isCorrect}
                    onChange={() => {
                      if (qType === "MULTIPLE_CHOICE") {
                        setChoices((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, isCorrect: !item.isCorrect } : item
                          )
                        );
                      } else {
                        setChoices((prev) =>
                          prev.map((item, i) => ({ ...item, isCorrect: i === idx }))
                        );
                      }
                    }}
                    className="h-4 w-4 accent-[#0F3D3E]"
                  />
                  <input
                    type="text"
                    value={c.content}
                    onChange={(e) =>
                      setChoices((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, content: e.target.value } : item
                        )
                      )
                    }
                    placeholder={`Phương án ${String.fromCharCode(65 + idx)}`}
                    required
                    className="h-9 flex-1 rounded border border-[#E4DDD0] bg-[#FFFDF9] px-2.5 text-sm"
                  />
                </div>
              ))}
            </div>
          ) : null}

          <Input
            label="Giải thích đáp án (tùy chọn)"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
          />

          {formError ? <p className="text-xs text-[#B9382C]">{formError}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu câu hỏi"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
