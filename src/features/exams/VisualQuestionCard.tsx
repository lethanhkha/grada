"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import { MathContent } from "@/components/ui/MathContent";
import {
  createDraftId,
  validateDraftQuestion,
  type DraftQuestion,
  type DraftQuestionType,
} from "@/lib/exam-parser";

const CHOICE_LETTERS = ["A", "B", "C", "D", "E", "F"];

function extractImageTags(html: string): Array<{ fullTag: string; src: string }> {
  const results: Array<{ fullTag: string; src: string }> = [];
  const regex = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    if (match[1]) {
      results.push({ fullTag: match[0], src: match[1] });
    }
  }
  return results;
}

export function VisualQuestionCard({
  question,
  index,
  total,
  highlighted = false,
  showReorder = true,
  showPoints = true,
  showTopicAndDifficulty = false,
  onChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onRemove,
}: {
  question: DraftQuestion;
  index: number;
  total: number;
  highlighted?: boolean;
  showReorder?: boolean;
  showPoints?: boolean;
  showTopicAndDifficulty?: boolean;
  onChange: (next: DraftQuestion) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
}) {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [expOpen, setExpOpen] = React.useState(Boolean(question.explanation));
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const updateWithValidation = (partial: Partial<DraftQuestion>) => {
    const merged: DraftQuestion = {
      ...question,
      ...partial,
      questionId: partial.questionId !== undefined ? partial.questionId : undefined,
    };
    merged.warnings = validateDraftQuestion(merged);
    onChange(merged);
  };

  const handleTypeChange = (nextType: DraftQuestionType) => {
    let nextChoices = question.choices;
    if (nextType === "ESSAY") {
      nextChoices = [];
    } else if (nextType === "TRUE_FALSE") {
      nextChoices = [
        { id: createDraftId("c"), content: "Đúng", isCorrect: true },
        { id: createDraftId("c"), content: "Sai", isCorrect: false },
      ];
    } else if (nextChoices.length < 2) {
      nextChoices = [
        { id: createDraftId("c"), content: "", isCorrect: true },
        { id: createDraftId("c"), content: "", isCorrect: false },
        { id: createDraftId("c"), content: "", isCorrect: false },
        { id: createDraftId("c"), content: "", isCorrect: false },
      ];
    } else if (nextType === "SINGLE_CHOICE") {
      const firstCorrectIdx = nextChoices.findIndex((c) => c.isCorrect);
      nextChoices = nextChoices.map((c, idx) => ({
        ...c,
        isCorrect: firstCorrectIdx >= 0 ? idx === firstCorrectIdx : idx === 0,
      }));
    }
    updateWithValidation({ type: nextType, choices: nextChoices });
  };

  const handleToggleCorrect = (choiceIdx: number) => {
    if (question.type === "MULTIPLE_CHOICE") {
      const nextChoices = question.choices.map((c, i) =>
        i === choiceIdx ? { ...c, isCorrect: !c.isCorrect } : c
      );
      updateWithValidation({ choices: nextChoices });
    } else {
      const nextChoices = question.choices.map((c, i) => ({
        ...c,
        isCorrect: i === choiceIdx,
      }));
      updateWithValidation({ choices: nextChoices });
    }
  };

  const handleChoiceTextChange = (choiceIdx: number, content: string) => {
    const nextChoices = question.choices.map((c, i) =>
      i === choiceIdx ? { ...c, content } : c
    );
    updateWithValidation({ choices: nextChoices });
  };

  const handleAddChoice = () => {
    if (question.choices.length >= 6) return;
    updateWithValidation({
      choices: [...question.choices, { id: createDraftId("c"), content: "", isCorrect: false }],
    });
  };

  const handleRemoveChoice = (choiceIdx: number) => {
    if (question.choices.length <= 2) return;
    updateWithValidation({
      choices: question.choices.filter((_, i) => i !== choiceIdx),
    });
  };

  const uploadImageFile = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data?.error?.message || "Tải ảnh thất bại.");
        return;
      }
      const imgSnippet = `<p><img src="${data.asset.url}" alt="Hình minh họa" /></p>`;
      const nextContent = question.contentHtml
        ? `${question.contentHtml}\n${imgSnippet}`
        : imgSnippet;
      updateWithValidation({ contentHtml: nextContent });
    } catch {
      setUploadError("Không thể kết nối máy chủ khi tải ảnh.");
    } finally {
      setUploading(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadImageFile(file);
    e.target.value = "";
  };

  const handleStemPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imgItem = items.find((item) => item.type.startsWith("image/"));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    await uploadImageFile(file);
  };

  const handleRemoveStemImage = (fullTag: string) => {
    const nextHtml = question.contentHtml
      .replace(fullTag, "")
      .replace(/<p>\s*<\/p>/gi, "")
      .trim();
    updateWithValidation({ contentHtml: nextHtml });
  };

  const stemImages = React.useMemo(
    () => extractImageTags(question.contentHtml),
    [question.contentHtml]
  );

  const hasWarning = question.warnings.length > 0;

  return (
    <article
      id={`studio-q-${question.clientId}`}
      className={`rounded border bg-[#FFFDF9] p-4 transition-all duration-200 sm:p-5 ${
        highlighted
          ? "border-[#B9382C] ring-2 ring-[#B9382C]/40"
          : hasWarning
            ? "border-[#B9382C]/60"
            : "border-[#E4DDD0]"
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num rounded bg-[#0F3D3E] px-2.5 py-1 text-xs font-semibold text-[#FFFDF9]">
            Câu {index + 1}
          </span>

          <select
            value={question.type}
            onChange={(e) => handleTypeChange(e.target.value as DraftQuestionType)}
            aria-label="Loại câu hỏi"
            className="h-8 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#1A1918] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
          >
            <option value="SINGLE_CHOICE">1 đáp án</option>
            <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
            <option value="TRUE_FALSE">Đúng / Sai</option>
            <option value="ESSAY">Tự luận</option>
          </select>

          {showPoints ? (
            <label className="flex items-center gap-1.5 text-xs text-[#57534E]">
              <span>Điểm:</span>
              <input
                type="number"
                step="0.25"
                min="0.01"
                max="100"
                value={question.points}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  updateWithValidation({ points: Number.isFinite(val) ? val : 0.25 });
                }}
                className="font-mono-num h-8 w-16 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2 text-right text-xs font-semibold text-[#1A1918]"
              />
            </label>
          ) : null}

          {question.questionId ? (
            <span className="rounded bg-[#E6F0EF] px-2 py-0.5 text-[11px] font-medium text-[#0F3D3E]">
              Từ Ngân hàng
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          {showReorder && onMoveUp ? (
            <button
              type="button"
              onClick={onMoveUp}
              disabled={index === 0}
              title="Di chuyển lên"
              className="rounded p-1.5 text-[#57534E] hover:bg-[#F2ECE1] disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {showReorder && onMoveDown ? (
            <button
              type="button"
              onClick={onMoveDown}
              disabled={index === total - 1}
              title="Di chuyển xuống"
              className="rounded p-1.5 text-[#57534E] hover:bg-[#F2ECE1] disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {onDuplicate ? (
            <button
              type="button"
              onClick={onDuplicate}
              title="Nhân bản câu hỏi"
              className="rounded p-1.5 text-[#57534E] hover:bg-[#F2ECE1] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              title="Xóa câu hỏi"
              className="rounded p-1.5 text-[#57534E] hover:bg-[#FDF0EE] hover:text-[#B9382C] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {showTopicAndDifficulty ? (
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1A1918]">Chủ đề / Chương</label>
            <input
              type="text"
              value={question.topic}
              onChange={(e) => updateWithValidation({ topic: e.target.value })}
              placeholder="Ví dụ: Vật lý đại cương"
              className="h-9 w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] px-3 text-sm text-[#1A1918]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1A1918]">Độ khó</label>
            <select
              value={question.difficulty}
              onChange={(e) =>
                updateWithValidation({
                  difficulty: e.target.value as DraftQuestion["difficulty"],
                })
              }
              className="h-9 w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] px-3 text-sm text-[#1A1918]"
            >
              <option value="EASY">Dễ</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HARD">Khó</option>
            </select>
          </div>
        </div>
      ) : null}

      {/* Stem */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#57534E]">
            Nội dung câu hỏi (hỗ trợ <code className="font-mono-num">$LaTeX$</code>)
          </span>
          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#0F3D3E] hover:underline">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{uploading ? "Đang tải..." : "Chèn ảnh"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadImage}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1A1918] cursor-pointer"
            >
              {previewOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{previewOpen ? "Ẩn xem trước" : "Xem trước toán"}</span>
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={question.contentHtml}
          onChange={(e) => updateWithValidation({ contentHtml: e.target.value })}
          onPaste={handleStemPaste}
          placeholder="Nhập nội dung câu hỏi (có thể dán ảnh Ctrl+V)... Ví dụ: Tính $I = \int_0^1 x^2 dx$"
          className="w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] p-3 text-sm leading-relaxed text-[#1A1918] placeholder:text-[#8C857B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
        />

        {uploadError ? <p className="text-xs text-[#B9382C]">{uploadError}</p> : null}

        {stemImages.length > 0 ? (
          <div className="flex flex-wrap gap-3 rounded border border-[#E4DDD0] bg-[#FAF7F2] p-2.5">
            {stemImages.map((img, i) => (
              <div
                key={`${img.src}-${i}`}
                className="group relative overflow-hidden rounded border border-[#E4DDD0] bg-[#FFFDF9] p-1"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.src}
                  alt={`Ảnh minh họa ${i + 1}`}
                  className="h-24 w-auto max-w-[220px] object-contain"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveStemImage(img.fullTag)}
                  title="Gỡ ảnh này"
                  className="mt-1 flex w-full items-center justify-center gap-1 rounded bg-[#FDF0EE] px-2 py-0.5 text-[11px] font-medium text-[#B9382C] hover:bg-[#B9382C] hover:text-[#FFFDF9] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Gỡ ảnh
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {previewOpen && question.contentHtml.trim() ? (
          <div className="rounded border border-dashed border-[#CFC6B6] bg-[#FAF7F2] p-3">
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[#8C857B]">
              Xem trước hiển thị
            </p>
            <MathContent html={question.contentHtml} className="text-sm leading-relaxed" />
          </div>
        ) : null}
      </div>

      {/* OMR Choices */}
      {question.type !== "ESSAY" ? (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#57534E]">
              Bấm vào vòng tròn chữ cái để chọn đáp án đúng
            </span>
            {question.choices.length < 6 && question.type !== "TRUE_FALSE" ? (
              <button
                type="button"
                onClick={handleAddChoice}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D3E] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm phương án
              </button>
            ) : null}
          </div>

          <div className="space-y-2">
            {question.choices.map((c, cIdx) => {
              const letter = CHOICE_LETTERS[cIdx] ?? String(cIdx + 1);
              return (
                <div key={c.id} className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleCorrect(cIdx)}
                    aria-pressed={c.isCorrect}
                    title={c.isCorrect ? "Đang chọn là đáp án đúng" : "Đặt làm đáp án đúng"}
                    className={`font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                      c.isCorrect
                        ? "border-[#0F3D3E] bg-[#0F3D3E] text-[#FFFDF9]"
                        : "border-[#CFC6B6] bg-[#FAF7F2] text-[#57534E] hover:border-[#0F3D3E] hover:text-[#0F3D3E]"
                    }`}
                  >
                    {letter}
                  </button>

                  <input
                    type="text"
                    value={c.content}
                    onChange={(e) => handleChoiceTextChange(cIdx, e.target.value)}
                    placeholder={`Nội dung phương án ${letter}...`}
                    className={`h-9 flex-1 rounded border px-3 text-sm text-[#1A1918] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] ${
                      c.isCorrect
                        ? "border-[#0F3D3E]/50 bg-[#E6F0EF]/35"
                        : "border-[#E4DDD0] bg-[#FAF7F2]"
                    }`}
                  />

                  {question.choices.length > 2 && question.type !== "TRUE_FALSE" ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveChoice(cIdx)}
                      title="Xóa phương án"
                      className="rounded p-1.5 text-[#8C857B] hover:bg-[#FDF0EE] hover:text-[#B9382C] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded border border-dashed border-[#E4DDD0] bg-[#FAF7F2] px-3 py-2 text-xs text-[#57534E]">
          Câu hỏi tự luận: học sinh sẽ nhập bài làm văn bản trực tiếp và giảng viên chấm bút đỏ.
        </div>
      )}

      {/* Collapsible Explanation */}
      <div className="mt-3 border-t border-[#E4DDD0] pt-2.5">
        <button
          type="button"
          onClick={() => setExpOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1A1918] cursor-pointer"
        >
          {expOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>Lời giải / Giải thích đáp án (tùy chọn)</span>
        </button>
        {expOpen ? (
          <textarea
            rows={2}
            value={question.explanation}
            onChange={(e) => updateWithValidation({ explanation: e.target.value })}
            placeholder="Nhập hướng dẫn giải để học sinh xem sau khi có kết quả..."
            className="mt-2 w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] p-2.5 text-xs text-[#1A1918] placeholder:text-[#8C857B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
          />
        ) : null}
      </div>

      {/* Warnings */}
      {hasWarning ? (
        <div className="mt-3 flex items-start gap-2 rounded border border-[#B9382C]/40 bg-[#FDF0EE] px-3 py-2 text-xs text-[#B9382C]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <ul className="space-y-0.5">
            {question.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
