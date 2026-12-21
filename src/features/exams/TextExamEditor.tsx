"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { parseExamText, type DraftQuestion } from "@/lib/exam-parser";

const SAMPLE_EXAM_TEXT = `Câu 1: Theo định luật II Newton, biểu thức nào sau đây đúng khi vật khối lượng $m$ chịu tác dụng hợp lực $F$? (0.5đ)
*A. $F = m \\cdot a$
B. $F = m / a$
C. $F = a / m$
D. $F = m + a$
Lời giải: Gia tốc cùng hướng với lực tác dụng: $a = F/m \\Rightarrow F = m \\cdot a$.

Câu 2: Thủ đô của Việt Nam là thành phố nào?
A. TP. Hồ Chí Minh    B. Hà Nội    C. Đà Nẵng    D. Hải Phòng
Đáp án: B

Câu 3: [Nhiều đáp án] Những số nào sau đây là số nguyên tố?
*A. 2
B. 4
*C. 7
D. 9

Câu 4: [Tự luận] Trình bày ngắn gọn định nghĩa động lượng của một vật chuyển động. (2đ)`;

const CHOICE_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function TextExamEditor({
  initialText = "",
  defaultTopic,
  onApplyToVisual,
}: {
  initialText?: string;
  defaultTopic?: string;
  onApplyToVisual: (questions: DraftQuestion[]) => void;
}) {
  const [rawText, setRawText] = React.useState(initialText || SAMPLE_EXAM_TEXT);
  const [debouncedText, setDebouncedText] = React.useState(rawText);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedText(rawText), 150);
    return () => clearTimeout(timer);
  }, [rawText]);

  const parsed = React.useMemo(
    () => parseExamText(debouncedText, { defaultTopic }),
    [debouncedText, defaultTopic]
  );

  const totalPoints = parsed.questions.reduce((acc, q) => acc + q.points, 0);
  const warningCount = parsed.questions.filter((q) => q.warnings.length > 0).length;

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setRawText((prev) => (prev ? `${prev}\n${snippet}` : snippet));
      return;
    }
    const start = el.selectionStart ?? rawText.length;
    const end = el.selectionEnd ?? rawText.length;
    const next = `${rawText.slice(0, start)}${snippet}${rawText.slice(end)}`;
    setRawText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  };

  const nextNum = parsed.questions.length + 1;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E4DDD0] bg-[#FFFDF9] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              insertSnippet(
                `\n\nCâu ${nextNum}: Nội dung câu hỏi...\n*A. Phương án đúng\nB. Phương án B\nC. Phương án C\nD. Phương án D`
              )
            }
          >
            + Câu trắc nghiệm
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              insertSnippet(`\n\nCâu ${nextNum}: [Tự luận] Nội dung câu hỏi... (2đ)`)
            }
          >
            + Câu tự luận
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => insertSnippet("$x^2 + y^2 = r^2$")}
          >
            + Công thức $...$
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => insertSnippet("\nLời giải: ")}
          >
            + Lời giải
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setRawText(SAMPLE_EXAM_TEXT)}
          >
            <FileText className="h-3.5 w-3.5" />
            Nạp đề mẫu
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F3D3E] hover:underline cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" />
          {guideOpen ? "Ẩn hướng dẫn cú pháp" : "Hướng dẫn cú pháp"}
        </button>
      </div>

      {guideOpen ? (
        <div className="rounded border border-[#E4DDD0] bg-[#F2ECE1] p-4 text-xs text-[#1A1918] space-y-1.5">
          <p className="font-semibold text-[#0F3D3E]">Quy ước tự soạn đề nhanh (chuẩn Azota):</p>
          <ul className="list-disc space-y-1 pl-5 text-[#57534E]">
            <li>
              Mỗi câu bắt đầu bằng <code className="font-mono-num text-[#1A1918]">Câu 1:</code> hoặc{" "}
              <code className="font-mono-num text-[#1A1918]">Câu 1.</code>, có thể kèm điểm{" "}
              <code className="font-mono-num text-[#1A1918]">(0.5đ)</code>.
            </li>
            <li>
              Đánh dấu đáp án đúng bằng dấu <code className="font-mono-num text-[#1A1918]">*</code> trước chữ cái (
              <code className="font-mono-num text-[#1A1918]">*A.</code>), hoặc dòng{" "}
              <code className="font-mono-num text-[#1A1918]">Đáp án: A, C</code> ngay dưới câu.
            </li>
            <li>
              Nhãn tùy chọn: <code className="font-mono-num text-[#1A1918]">[Nhiều đáp án]</code>,{" "}
              <code className="font-mono-num text-[#1A1918]">[Đúng/Sai]</code>,{" "}
              <code className="font-mono-num text-[#1A1918]">[Tự luận]</code>.
            </li>
            <li>
              Công thức toán viết trong cặp dấu <code className="font-mono-num text-[#1A1918]">$...$</code>, lời giải bắt đầu bằng{" "}
              <code className="font-mono-num text-[#1A1918]">Lời giải:</code>.
            </li>
          </ul>
        </div>
      ) : null}

      {/* Split Screen */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-[#57534E]">
              <span className="font-medium text-[#1A1918]">Trình soạn thảo văn bản đề thi</span>
              <span>Cập nhật xem trước trực tiếp</span>
            </div>
            <textarea
              ref={textareaRef}
              rows={20}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Dán hoặc gõ nội dung đề thi tại đây..."
              className="font-mono-num w-full rounded border border-[#E4DDD0] bg-[#FAF7F2] p-3 text-xs leading-6 text-[#1A1918] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
            />
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="flex h-full flex-col rounded border border-[#E4DDD0] bg-[#FFFDF9] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-num font-semibold text-[#0F3D3E]">
                  {parsed.questions.length} câu hỏi
                </span>
                <span className="font-mono-num text-[#57534E]">
                  Tổng {totalPoints.toFixed(2)} điểm
                </span>
                {warningCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#B9382C]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {warningCount} câu cần kiểm tra
                  </span>
                ) : parsed.questions.length > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#2D6A4F]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Hợp lệ
                  </span>
                ) : null}
              </div>

              <Button
                type="button"
                size="sm"
                disabled={parsed.questions.length === 0}
                onClick={() => onApplyToVisual(parsed.questions)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Chuyển sang Soạn trực quan
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            {parsed.globalWarnings.length > 0 ? (
              <div className="mb-3 rounded border border-[#B9382C]/40 bg-[#FDF0EE] p-3 text-xs text-[#B9382C]">
                {parsed.globalWarnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            ) : null}

            <div className="max-h-[480px] flex-1 space-y-3 overflow-y-auto pr-1">
              {parsed.questions.map((q, idx) => (
                <div
                  key={q.clientId}
                  className={`rounded border p-3 text-sm ${
                    q.warnings.length > 0
                      ? "border-[#B9382C]/50 bg-[#FDF0EE]/40"
                      : "border-[#E4DDD0] bg-[#FAF7F2]"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-mono-num font-semibold text-[#0F3D3E]">
                      Câu {idx + 1} ({q.points}đ)
                    </span>
                    <span className="rounded bg-[#F2ECE1] px-2 py-0.5 text-[11px] text-[#57534E]">
                      {q.type === "ESSAY"
                        ? "Tự luận"
                        : q.type === "MULTIPLE_CHOICE"
                          ? "Nhiều đáp án"
                          : q.type === "TRUE_FALSE"
                            ? "Đúng / Sai"
                            : "1 đáp án"}
                    </span>
                  </div>

                  <MathContent html={q.contentHtml} className="text-sm leading-relaxed" />

                  {q.choices.length > 0 ? (
                    <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {q.choices.map((c, cIdx) => (
                        <div
                          key={c.id}
                          className={`flex items-start gap-1.5 rounded border px-2.5 py-1.5 text-xs ${
                            c.isCorrect
                              ? "border-[#0F3D3E] bg-[#E6F0EF] font-medium text-[#0F3D3E]"
                              : "border-[#E4DDD0] bg-[#FFFDF9] text-[#1A1918]"
                          }`}
                        >
                          <span className="font-mono-num font-semibold">
                            {CHOICE_LETTERS[cIdx] ?? cIdx + 1}.
                          </span>
                          <MathContent html={c.content} className="text-xs" />
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {q.warnings.length > 0 ? (
                    <p className="mt-2 text-xs text-[#B9382C]">{q.warnings.join(" ")}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
