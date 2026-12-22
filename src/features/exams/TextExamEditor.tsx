"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FileText,
  ImagePlus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MathContent } from "@/components/ui/MathContent";
import { QuickPointModal } from "@/features/exams/QuickPointModal";
import {
  choiceToEditableText,
  parseExamText,
  serializeDraftToText,
  type DraftQuestion,
} from "@/lib/exam-parser";

type QuestionRange = {
  startLine: number;
  startOffset: number;
  endOffset: number;
};

function getQuestionRanges(text: string): QuestionRange[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const qStartRe = /^(?:Câu|Bài)\s*\d+\s*[:.)]\s*/i;
  const answerKeyRe = /^(?:BẢNG\s+)?ĐÁP\s+ÁN(?:\s+CHI\s+TIẾT)?\s*:?\s*$/i;

  const ranges: QuestionRange[] = [];
  let offset = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (answerKeyRe.test(trimmed)) {
      break;
    }
    if (qStartRe.test(trimmed)) {
      if (ranges.length > 0) {
        ranges[ranges.length - 1]!.endOffset = Math.max(0, offset - 1);
      }
      ranges.push({
        startLine: i,
        startOffset: offset,
        endOffset: normalized.length,
      });
    }
    offset += lines[i].length + 1;
  }

  return ranges;
}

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

async function uploadImageBlob(file: Blob, fileName = "pasted-image.png"): Promise<string | null> {
  const fd = new FormData();
  fd.append("file", file, fileName);
  const res = await fetch("/api/v1/uploads", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Tải ảnh thất bại.");
  }
  return data?.asset?.url ?? null;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const ext = mime.split("/")[1] === "jpeg" ? "jpg" : mime.split("/")[1] || "png";
  return { blob: new Blob([bytes], { type: mime }), ext };
}

function highlightInlineTokens(text: string): React.ReactNode {
  const tokenRegex =
    /(!\[[^\]]*\]\((?:\/api\/v1\/uploads\/|https?:\/\/)[^)\s]+\)|\[(?:Nhiều đáp án|Tự luận|Đúng\s*\/?\s*Sai)\]|\(\d+(?:[.,]\d+)?\s*(?:đ|điểm|diem|pts?)\)|\*[A-F][.)]\s|[A-F][.)]\s)/gi;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith("![")) {
      parts.push(
        <span key={keyIdx++} className="rounded bg-accent-teal-tint px-0.5 font-medium text-accent-teal">
          {tok}
        </span>
      );
    } else if (tok.startsWith("[") || tok.startsWith("(")) {
      parts.push(
        <span key={keyIdx++} className="font-semibold text-status-warn">
          {tok}
        </span>
      );
    } else if (tok.startsWith("*")) {
      parts.push(
        <span
          key={keyIdx++}
          className="rounded bg-accent-teal-tint px-0.5 font-bold text-accent-red"
        >
          {tok}
        </span>
      );
    } else {
      parts.push(
        <span key={keyIdx++} className="font-semibold text-accent-red">
          {tok}
        </span>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function highlightLine(line: string): React.ReactNode {
  if (!line) return "\u00A0";

  const qMatch = /^((?:Câu|Bài)\s*\d+\s*[:.)]\s*)(.*)$/i.exec(line);
  if (qMatch) {
    return (
      <>
        <span className="font-bold text-accent-teal">{qMatch[1]}</span>
        {highlightInlineTokens(qMatch[2])}
      </>
    );
  }

  const expMatch = /^((?:Lời giải|Giải thích|Hướng dẫn giải|Đáp án(?:\s*đúng)?)\s*[:.]\s*)(.*)$/i.exec(
    line
  );
  if (expMatch) {
    return (
      <>
        <span className="font-semibold text-status-save">{expMatch[1]}</span>
        {highlightInlineTokens(expMatch[2])}
      </>
    );
  }

  return highlightInlineTokens(line);
}

export function TextExamEditor({
  initialText = "",
  defaultTopic,
  title,
  onTitleChange,
  saving = false,
  onQuickSave,
  onApplyToVisual,
}: {
  initialText?: string;
  defaultTopic?: string;
  title?: string;
  onTitleChange?: (nextTitle: string) => void;
  saving?: boolean;
  onQuickSave?: (questions: DraftQuestion[], publishNow: boolean) => void;
  onApplyToVisual: (questions: DraftQuestion[]) => void;
}) {
  const [rawText, setRawText] = React.useState(initialText || SAMPLE_EXAM_TEXT);
  const [debouncedText, setDebouncedText] = React.useState(rawText);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [quickPointOpen, setQuickPointOpen] = React.useState(false);
  const [uploadingImg, setUploadingImg] = React.useState(false);
  const [imgError, setImgError] = React.useState<string | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = React.useState<number | null>(null);
  const [mobileTab, setMobileTab] = React.useState<"editor" | "preview">("editor");

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = React.useRef<HTMLPreElement | null>(null);
  const gutterRef = React.useRef<HTMLDivElement | null>(null);
  const imageInputRef = React.useRef<HTMLInputElement | null>(null);
  const suppressPreviewScrollRef = React.useRef(false);

  React.useEffect(() => {
    if (initialText) {
      setRawText(initialText);
    }
  }, [initialText]);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedText(rawText), 150);
    return () => clearTimeout(timer);
  }, [rawText]);

  const parsed = React.useMemo(
    () => parseExamText(debouncedText, { defaultTopic }),
    [debouncedText, defaultTopic]
  );

  const questionRanges = React.useMemo(() => getQuestionRanges(rawText), [rawText]);

  const totalPoints = parsed.questions.reduce((acc, q) => acc + q.points, 0);
  const warningCount = parsed.questions.filter((q) => q.warnings.length > 0).length;
  const lines = React.useMemo(() => rawText.split("\n"), [rawText]);

  const handleCursorSync = React.useCallback(() => {
    const ta = textareaRef.current;
    if (!ta || questionRanges.length === 0) return;
    const pos = ta.selectionStart ?? 0;
    let foundIdx = questionRanges.findIndex((r) => pos >= r.startOffset && pos <= r.endOffset);
    if (foundIdx === -1) {
      for (let i = questionRanges.length - 1; i >= 0; i -= 1) {
        if (pos >= questionRanges[i]!.startOffset) {
          foundIdx = i;
          break;
        }
      }
    }
    if (foundIdx >= 0 && foundIdx !== activeQuestionIdx) {
      setActiveQuestionIdx(foundIdx);
      if (!suppressPreviewScrollRef.current) {
        document
          .getElementById(`text-preview-q-${foundIdx}`)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }, [questionRanges, activeQuestionIdx]);

  const jumpEditorToQuestion = (idx: number, focusEditor = true) => {
    setActiveQuestionIdx(idx);
    const range = questionRanges[idx];
    const ta = textareaRef.current;
    if (!range || !ta) return;

    const lineHeightPx = 24; // leading-6
    const targetTop = Math.max(0, range.startLine * lineHeightPx - 12);
    ta.scrollTop = targetTop;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = targetTop;
      highlightRef.current.scrollLeft = 0;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = targetTop;
    }
    if (focusEditor) {
      suppressPreviewScrollRef.current = true;
      ta.focus();
      ta.setSelectionRange(range.startOffset, range.startOffset);
      requestAnimationFrame(() => {
        suppressPreviewScrollRef.current = false;
      });
    }
  };

  const applyInstantQuestionUpdate = (nextQuestions: DraftQuestion[], qIdx: number) => {
    const serialized = serializeDraftToText(nextQuestions);
    setRawText(serialized);
    setDebouncedText(serialized);
    setActiveQuestionIdx(qIdx);
  };

  const handleToggleChoiceCorrect = (qIdx: number, cIdx: number) => {
    const nextQuestions = parsed.questions.map((q, idx) => {
      if (idx !== qIdx) return q;
      const choices =
        q.type === "MULTIPLE_CHOICE"
          ? q.choices.map((c, i) => (i === cIdx ? { ...c, isCorrect: !c.isCorrect } : c))
          : q.choices.map((c, i) => ({ ...c, isCorrect: i === cIdx }));
      return { ...q, choices };
    });
    applyInstantQuestionUpdate(nextQuestions, qIdx);
  };

  const handleEditChoiceText = (qIdx: number, cIdx: number, nextContent: string) => {
    const nextQuestions = parsed.questions.map((q, idx) => {
      if (idx !== qIdx) return q;
      const choices = q.choices.map((c, i) => (i === cIdx ? { ...c, content: nextContent } : c));
      return { ...q, choices };
    });
    applyInstantQuestionUpdate(nextQuestions, qIdx);
  };

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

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

  const handleInsertImageFile = async (file: File) => {
    setImgError(null);
    setUploadingImg(true);
    try {
      const url = await uploadImageBlob(file, file.name);
      if (url) {
        insertSnippet(`\n![Hình minh họa](${url})\n`);
      }
    } catch (err) {
      setImgError(err instanceof Error ? err.message : "Không thể tải ảnh lên.");
    } finally {
      setUploadingImg(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItems = items.filter((item) => item.type.startsWith("image/"));

    if (imageItems.length > 0) {
      e.preventDefault();
      setImgError(null);
      setUploadingImg(true);
      try {
        const urls: string[] = [];
        for (const item of imageItems) {
          const file = item.getAsFile();
          if (!file) continue;
          const url = await uploadImageBlob(file, file.name || "pasted.png");
          if (url) urls.push(`![Hình minh họa](${url})`);
        }
        if (urls.length > 0) {
          insertSnippet(`\n${urls.join("\n")}\n`);
        }
      } catch (err) {
        setImgError(err instanceof Error ? err.message : "Không thể tải ảnh dán từ clipboard.");
      } finally {
        setUploadingImg(false);
      }
      return;
    }

    const html = e.clipboardData?.getData("text/html") ?? "";
    if (html && /<img\b[^>]*src=["']data:image\//i.test(html)) {
      e.preventDefault();
      setImgError(null);
      setUploadingImg(true);
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        const imgs = Array.from(doc.querySelectorAll("img"));

        for (const img of imgs) {
          const src = img.getAttribute("src") ?? "";
          const parsedData = dataUrlToBlob(src);
          let replacementText = "";
          if (parsedData) {
            const url = await uploadImageBlob(parsedData.blob, `word-paste.${parsedData.ext}`);
            if (url) {
              replacementText = `\n![Hình minh họa](${url})\n`;
            }
          }
          const textNode = doc.createTextNode(replacementText);
          img.replaceWith(textNode);
        }

        const extracted = (doc.body.innerText || doc.body.textContent || "")
          .replace(/\r\n?/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (extracted) {
          insertSnippet(extracted);
        }
      } catch (err) {
        setImgError(err instanceof Error ? err.message : "Không thể xử lý ảnh khi dán từ Word.");
      } finally {
        setUploadingImg(false);
      }
    }
  };

  const nextNum = parsed.questions.length + 1;

  return (
    <div className="space-y-4">
      {onTitleChange && onQuickSave ? (
        <div className="flex flex-col gap-3 rounded border border-paper-rule bg-paper-sheet p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <input
              type="text"
              value={title ?? ""}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Nhập tên đề thi tại đây để lưu hoặc xuất bản thẳng..."
              aria-label="Tên đề thi"
              className="h-9 w-full rounded border border-paper-rule bg-paper-canvas px-3 text-sm font-medium text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={saving || parsed.questions.length === 0}
              onClick={() => onQuickSave(parsed.questions, false)}
            >
              Lưu nháp
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving || parsed.questions.length === 0}
              onClick={() => onQuickSave(parsed.questions, true)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {saving ? "Đang lưu..." : "Xuất bản đề"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-col gap-2 rounded border border-paper-rule bg-paper-sheet p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible sm:pb-0 [&>button]:shrink-0">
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
            variant="secondary"
            disabled={uploadingImg}
            onClick={() => imageInputRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {uploadingImg ? "Đang tải ảnh..." : "+ Chèn ảnh"}
          </Button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleInsertImageFile(file);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={parsed.questions.length === 0}
            onClick={() => setQuickPointOpen(true)}
          >
            <Calculator className="h-3.5 w-3.5" />
            Chia điểm nhanh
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
          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-teal hover:underline cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" />
          {guideOpen ? "Ẩn hướng dẫn cú pháp" : "Hướng dẫn cú pháp"}
        </button>
      </div>

      {imgError ? (
        <div
          role="alert"
          className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red"
        >
          {imgError}
        </div>
      ) : null}

      {guideOpen ? (
        <div className="rounded border border-paper-rule bg-paper-stone p-4 text-xs text-ink-primary space-y-1.5">
          <p className="font-semibold text-accent-teal">Quy ước tự soạn đề nhanh (chuẩn Grada):</p>
          <ul className="list-disc space-y-1 pl-5 text-ink-secondary">
            <li>
              Mỗi câu bắt đầu bằng <code className="font-mono-num text-ink-primary">Câu 1:</code> hoặc{" "}
              <code className="font-mono-num text-ink-primary">Câu 1.</code>, có thể kèm điểm{" "}
              <code className="font-mono-num text-ink-primary">(0.5đ)</code>.
            </li>
            <li>
              Đánh dấu đáp án đúng bằng dấu <code className="font-mono-num text-ink-primary">*</code> trước chữ cái (
              <code className="font-mono-num text-ink-primary">*A.</code>), hoặc dòng{" "}
              <code className="font-mono-num text-ink-primary">Đáp án: A, C</code> ngay dưới câu.
            </li>
            <li>
              Nhãn tùy chọn: <code className="font-mono-num text-ink-primary">[Nhiều đáp án]</code>,{" "}
              <code className="font-mono-num text-ink-primary">[Đúng/Sai]</code>,{" "}
              <code className="font-mono-num text-ink-primary">[Tự luận]</code>.
            </li>
            <li>
              Ảnh minh họa: bấm <strong>+ Chèn ảnh</strong> hoặc dán trực tiếp (<code className="font-mono-num text-ink-primary">Ctrl+V</code>) ảnh chụp màn hình / nội dung từ Word.
            </li>
            <li>
              Công thức toán viết trong cặp dấu <code className="font-mono-num text-ink-primary">$...$</code>, lời giải bắt đầu bằng{" "}
              <code className="font-mono-num text-ink-primary">Lời giải:</code>.
            </li>
          </ul>
        </div>
      ) : null}

      {/* Tab chuyển nhanh Soạn thảo / Xem trước trên Mobile */}
      <div className="grid grid-cols-2 gap-1 rounded border border-paper-rule bg-paper-stone p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("editor")}
          className={`rounded px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "editor"
              ? "bg-paper-sheet text-accent-teal shadow-xs"
              : "text-ink-secondary"
          }`}
        >
          Soạn thảo
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={`rounded px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === "preview"
              ? "bg-paper-sheet text-accent-teal shadow-xs"
              : "text-ink-secondary"
          }`}
        >
          Xem trước ({parsed.questions.length} câu)
        </button>
      </div>

      {/* Split Screen */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`lg:col-span-6 ${mobileTab === "editor" ? "block" : "hidden lg:block"}`}>
          <div className="rounded border border-paper-rule bg-paper-sheet p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-ink-secondary">
              <span className="font-medium text-ink-primary">Trình soạn thảo văn bản đề thi</span>
              <span className="hidden sm:inline">Hỗ trợ tô màu cú pháp & dán ảnh Ctrl+V</span>
            </div>

            <div className="flex h-[420px] overflow-hidden rounded border border-paper-rule bg-paper-canvas focus-within:ring-2 focus-within:ring-accent-teal sm:h-[520px]">
              {/* Gutter line numbers */}
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="font-mono-num w-10 shrink-0 select-none overflow-hidden border-r border-paper-rule bg-paper-stone py-3 pr-2 text-right text-xs leading-6 text-ink-muted"
              >
                {lines.map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>

              {/* Synchronized Highlight Overlay + Transparent Textarea */}
              <div className="relative flex-1 overflow-hidden">
                <pre
                  ref={highlightRef}
                  aria-hidden="true"
                  className="font-mono-num pointer-events-none h-full w-full overflow-hidden whitespace-pre-wrap break-words p-3 text-xs leading-6 text-ink-primary"
                >
                  {lines.map((line, i) => (
                    <React.Fragment key={i}>
                      {highlightLine(line)}
                      {i < lines.length - 1 ? "\n" : null}
                    </React.Fragment>
                  ))}
                </pre>
                <textarea
                  ref={textareaRef}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  onScroll={syncScroll}
                  onClick={handleCursorSync}
                  onKeyUp={handleCursorSync}
                  onSelect={handleCursorSync}
                  onPaste={handlePaste}
                  spellCheck={false}
                  placeholder="Dán hoặc gõ nội dung đề thi tại đây (hỗ trợ dán ảnh Ctrl+V)..."
                  className="font-mono-num absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent p-3 text-xs leading-6 text-transparent caret-ink-primary selection:bg-accent-teal/20 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className={`lg:col-span-6 ${mobileTab === "preview" ? "block" : "hidden lg:block"}`}>
          <div className="flex h-full flex-col rounded border border-paper-rule bg-paper-sheet p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-paper-rule pb-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-num font-semibold text-accent-teal">
                  {parsed.questions.length} câu hỏi
                </span>
                <span className="font-mono-num text-ink-secondary">
                  Tổng {totalPoints.toFixed(2)} điểm
                </span>
                {warningCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-accent-red">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {warningCount} câu cần kiểm tra
                  </span>
                ) : parsed.questions.length > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-status-save">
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
              <div className="mb-3 rounded border border-accent-red/40 bg-accent-red-tint p-3 text-xs text-accent-red">
                {parsed.globalWarnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            ) : null}

            <div className="max-h-[460px] flex-1 space-y-3 overflow-y-auto pr-1 sm:max-h-[500px]">
              {parsed.questions.map((q, idx) => {
                const isActive = activeQuestionIdx === idx;
                return (
                  <div
                    key={q.clientId}
                    id={`text-preview-q-${idx}`}
                    onClick={(e) => {
                      const tag = (e.target as HTMLElement).tagName;
                      if (tag === "BUTTON" || tag === "INPUT" || (e.target as HTMLElement).closest("button")) {
                        setActiveQuestionIdx(idx);
                        return;
                      }
                      jumpEditorToQuestion(idx, true);
                    }}
                    className={`rounded border p-3 text-sm transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? "border-accent-teal bg-paper-sheet ring-1 ring-accent-teal"
                        : q.warnings.length > 0
                          ? "border-accent-red/50 bg-accent-red-tint/40 hover:border-accent-red"
                          : "border-paper-rule bg-paper-canvas hover:border-paper-strong"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-mono-num font-semibold text-accent-teal">
                        Câu {idx + 1} ({q.points}đ)
                      </span>
                      <span className="rounded bg-paper-stone px-2 py-0.5 text-[11px] text-ink-secondary">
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
                        {q.choices.map((c, cIdx) => {
                          const letter = CHOICE_LETTERS[cIdx] ?? String(cIdx + 1);
                          const plainChoice = choiceToEditableText(c.content);
                          const hasRichSyntax = /\$|<img\b/i.test(c.content);
                          return (
                            <div
                              key={`${q.clientId}-c-${cIdx}`}
                              className={`flex items-start gap-1.5 rounded border px-2 py-1.5 text-xs transition-colors ${
                                c.isCorrect
                                  ? "border-accent-teal bg-accent-teal-tint text-accent-teal"
                                  : "border-paper-rule bg-paper-sheet text-ink-primary"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleChoiceCorrect(idx, cIdx)}
                                title={
                                  c.isCorrect
                                    ? "Đang chọn là đáp án đúng (bấm để đổi)"
                                    : "Bấm để chọn làm đáp án đúng"
                                }
                                className={`font-mono-num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                                  c.isCorrect
                                    ? "border-accent-teal bg-accent-teal text-on-accent"
                                    : "border-paper-strong bg-paper-canvas text-ink-secondary hover:border-accent-teal hover:text-accent-teal"
                                }`}
                              >
                                {letter}
                              </button>
                              <div className="min-w-0 flex-1 space-y-1">
                                <input
                                  type="text"
                                  value={hasRichSyntax ? c.content : plainChoice}
                                  onChange={(e) => handleEditChoiceText(idx, cIdx, e.target.value)}
                                  aria-label={`Sửa phương án ${letter} câu ${idx + 1}`}
                                  className="w-full rounded bg-transparent px-1 py-0.5 text-xs font-medium text-inherit focus:bg-paper-sheet focus:outline-none focus:ring-1 focus:ring-accent-teal"
                                />
                                {hasRichSyntax ? (
                                  <MathContent html={c.content} className="px-1 text-xs" />
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}

                    {q.warnings.length > 0 ? (
                      <p className="mt-2 text-xs text-accent-red">{q.warnings.join(" ")}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <QuickPointModal
        open={quickPointOpen}
        onClose={() => setQuickPointOpen(false)}
        questions={parsed.questions}
        onApply={(nextQuestions) => {
          setRawText(serializeDraftToText(nextQuestions));
        }}
      />
    </div>
  );
}
