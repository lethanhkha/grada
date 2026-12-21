import mammoth from "mammoth";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseExamHtml, validateDraftQuestion, type DraftQuestion } from "@/lib/exam-parser";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { sanitizeQuestionHtml } from "@/server/lib/sanitize";
import { saveValidatedImage } from "@/server/storage/uploadStorage";

export const MAX_DOCX_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_UNCOMPRESSED_DOCX_BYTES = 15 * 1024 * 1024; // 15 MB anti-ZIP-bomb
const MAX_ZIP_ENTRIES = 500;
const MAX_IMPORTED_QUESTIONS = 200;

function validateDocxZipStructure(buffer: Buffer): void {
  if (
    buffer.length < 30 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Tệp không phải định dạng .docx hợp lệ (sai chữ ký tệp).",
      400
    );
  }

  // Find End of Central Directory (PK\x05\x06) within the last 64KB + 22 bytes
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new AppError("VALIDATION_ERROR", "Cấu trúc tệp .docx bị hỏng.", 400);
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES || cdOffset >= buffer.length) {
    throw new AppError("VALIDATION_ERROR", "Tệp .docx vượt quá giới hạn cấu trúc cho phép.", 400);
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let hasDocumentXml = false;

  for (let i = 0; i < totalEntries; i += 1) {
    if (
      cursor + 46 > buffer.length ||
      buffer[cursor] !== 0x50 ||
      buffer[cursor + 1] !== 0x4b ||
      buffer[cursor + 2] !== 0x01 ||
      buffer[cursor + 3] !== 0x02
    ) {
      throw new AppError("VALIDATION_ERROR", "Cấu trúc nén của tệp .docx không hợp lệ.", 400);
    }

    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_DOCX_BYTES) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Dung lượng giải nén của tệp .docx vượt quá 15MB cho phép.",
        400
      );
    }

    const nameEnd = cursor + 46 + fileNameLen;
    if (nameEnd > buffer.length) {
      throw new AppError("VALIDATION_ERROR", "Tệp .docx bị lỗi tiêu đề nội bộ.", 400);
    }

    const fileName = buffer.subarray(cursor + 46, nameEnd).toString("utf8");
    if (fileName === "word/document.xml") {
      hasDocumentXml = true;
    }

    cursor = nameEnd + extraLen + commentLen;
  }

  if (!hasDocumentXml) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Tệp .docx thiếu nội dung tài liệu Word (word/document.xml).",
      400
    );
  }
}

export async function importDocxToDraft(principal: Principal, file: File) {
  if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
    throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được nhập đề từ file .docx.", 403);
  }

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".docx")) {
    throw new AppError("VALIDATION_ERROR", "Hiện tại chỉ hỗ trợ tệp định dạng .docx.", 400);
  }

  if (file.size === 0 || file.size > MAX_DOCX_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Tệp .docx phải có dung lượng từ 1B đến 5MB.", 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  validateDocxZipStructure(buffer);

  const suggestedTitle =
    file.name.replace(/\.docx$/i, "").replace(/[_-]+/g, " ").trim() || "Đề thi nhập từ Word";

  const imageWarnings: string[] = [];

  const result = await mammoth.convertToHtml(
    { buffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        try {
          const imgBuffer = await image.read();
          const saved = await saveValidatedImage(imgBuffer);
          const asset = await prisma.uploadedAsset.create({
            data: {
              ownerId: principal.id,
              storedName: saved.storedName,
              mimeType: saved.mimeType,
              sizeBytes: saved.sizeBytes,
            },
          });
          return {
            src: `/api/v1/uploads/${asset.id}`,
            alt: "Hình minh họa câu hỏi",
          };
        } catch {
          imageWarnings.push(
            "Một số ảnh trong file .docx không phải định dạng PNG/JPEG/WebP/GIF hợp lệ hoặc vượt quá 5MB nên đã được bỏ qua."
          );
          return { src: "" };
        }
      }),
    }
  );

  const parsed = parseExamHtml(result.value, { defaultTopic: suggestedTitle });
  if (parsed.questions.length > MAX_IMPORTED_QUESTIONS) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Mỗi tệp .docx chỉ hỗ trợ tối đa ${MAX_IMPORTED_QUESTIONS} câu hỏi.`,
      400
    );
  }

  const sanitizedQuestions: DraftQuestion[] = parsed.questions.map((q) => {
    const contentHtml = sanitizeQuestionHtml(q.contentHtml);
    const explanation = q.explanation ? sanitizeQuestionHtml(q.explanation) : "";
    const choices = q.choices.map((c) => ({
      ...c,
      content: /<img\b/i.test(c.content) ? sanitizeQuestionHtml(c.content) : c.content,
    }));
    const next: DraftQuestion = {
      ...q,
      contentHtml,
      explanation,
      choices,
    };
    next.warnings = validateDraftQuestion(next);
    return next;
  });

  const uniqueImageWarnings = Array.from(new Set(imageWarnings));

  return {
    suggestedTitle,
    questions: sanitizedQuestions,
    globalWarnings: [...parsed.globalWarnings, ...uniqueImageWarnings],
  };
}
