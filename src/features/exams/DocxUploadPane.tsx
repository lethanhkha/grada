"use client";

import * as React from "react";
import { Download, FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { DraftQuestion } from "@/lib/exam-parser";

export function DocxUploadPane({
  onImported,
}: {
  onImported: (result: {
    suggestedTitle: string;
    questions: DraftQuestion[];
    globalWarnings: string[];
  }) => void;
}) {
  const [dragging, setDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const processFile = async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".docx")) {
      setError("Hiện tại Grada chỉ hỗ trợ tệp định dạng .docx.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Dung lượng tệp .docx vượt quá giới hạn 5MB.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/exams/import-docx", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không thể đọc tệp .docx.");
        return;
      }
      onImported(data);
    } catch {
      setError("Không thể kết nối máy chủ khi tải lên tệp .docx.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processFile(file);
          }}
          className={`flex flex-col items-center justify-center rounded border-2 border-dashed p-10 text-center transition-colors ${
            dragging
              ? "border-accent-teal bg-accent-teal-tint/40"
              : "border-paper-strong bg-paper-sheet"
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded border border-paper-rule bg-paper-canvas text-accent-teal">
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <FileUp className="h-6 w-6" />
            )}
          </div>
          <h3 className="font-editorial text-xl font-semibold text-ink-primary">
            {uploading ? "Đang phân tích đề thi từ Word..." : "Tải lên tệp đề thi .docx"}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
            Kéo thả tệp Word (<code className="font-mono-num">.docx</code>, tối đa 5MB) vào đây
            hoặc bấm nút bên dưới. Hệ thống tự nhận diện câu hỏi, đáp án đúng, ảnh nhúng (PNG, JPEG, WebP, GIF ≤ 5MB/ảnh) và công thức KaTeX.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processFile(file);
              e.target.value = "";
            }}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <FileUp className="h-4 w-4" />
              Chọn tệp .docx từ máy
            </Button>

            <a
              href="/templates/grada-mau-de-thi.docx"
              download
              className="inline-flex h-10 items-center justify-center gap-2 rounded border border-paper-strong bg-paper-canvas px-4 text-sm font-medium text-ink-primary hover:bg-paper-stone"
            >
              <Download className="h-4 w-4" />
              Tải file mẫu .docx
            </a>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 w-full max-w-md rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red"
            >
              {error}
            </div>
          ) : null}
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="rounded border border-paper-rule bg-paper-sheet p-5 space-y-3">
          <h3 className="font-editorial text-lg font-semibold text-ink-primary">
            Định dạng Word hỗ trợ (chuẩn Grada)
          </h3>
          <ul className="space-y-2.5 text-xs leading-relaxed text-ink-secondary">
            <li>
              <strong className="text-ink-primary">1. Đánh số câu hỏi:</strong> Bắt đầu bằng{" "}
              <code className="font-mono-num text-ink-primary">Câu 1:</code>,{" "}
              <code className="font-mono-num text-ink-primary">Câu 1.</code> hoặc{" "}
              <code className="font-mono-num text-ink-primary">Bài 1:</code>. Có thể ghi điểm như{" "}
              <code className="font-mono-num text-ink-primary">(0.5đ)</code>.
            </li>
            <li>
              <strong className="text-ink-primary">2. Đánh dấu đáp án đúng:</strong> Đặt dấu{" "}
              <code className="font-mono-num text-ink-primary">*</code> trước đáp án (
              <code className="font-mono-num text-ink-primary">*A.</code>), gạch chân / in đậm chữ cái đáp án trong Word, ghi dòng{" "}
              <code className="font-mono-num text-ink-primary">Đáp án: B</code> hoặc bảng{" "}
              <code className="font-mono-num text-ink-primary">ĐÁP ÁN</code> ở cuối tệp.
            </li>
            <li>
              <strong className="text-ink-primary">3. Phân loại tự động:</strong> Nhãn{" "}
              <code className="font-mono-num text-ink-primary">[Nhiều đáp án]</code>,{" "}
              <code className="font-mono-num text-ink-primary">[Tự luận]</code> hoặc câu không có lựa chọn{" "}
              <code className="font-mono-num text-ink-primary">A. B.</code> sẽ tự chuyển sang Tự luận.
            </li>
            <li>
              <strong className="text-ink-primary">4. Công thức & Hình ảnh:</strong> Ảnh PNG/JPEG nhúng trong Word sẽ tự động lưu bảo mật; công thức dùng cú pháp{" "}
              <code className="font-mono-num text-ink-primary">$...$</code>.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
