import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/server/http/errors";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

export type DetectedImageMime = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export function detectImageMagicBytes(buffer: Buffer): DetectedImageMime | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString("ascii");
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return "image/gif";
  }

  return null;
}

export function getUploadRootDir(): string {
  const dir = process.env.UPLOAD_DIR || "./storage/uploads";
  return path.resolve(process.cwd(), dir);
}

export async function saveValidatedImage(buffer: Buffer): Promise<{
  storedName: string;
  mimeType: DetectedImageMime;
  sizeBytes: number;
}> {
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Ảnh phải có dung lượng từ 1B đến 5MB.", 400);
  }

  const mimeType = detectImageMagicBytes(buffer);
  if (!mimeType) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Tệp tải lên không phải ảnh PNG, JPEG, WebP hoặc GIF hợp lệ.",
      400
    );
  }

  const ext =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/jpeg"
        ? "jpg"
        : mimeType === "image/webp"
          ? "webp"
          : "gif";
  const storedName = `${crypto.randomUUID()}.${ext}`;
  const rootDir = getUploadRootDir();
  await fs.mkdir(rootDir, { recursive: true });
  await fs.writeFile(path.join(rootDir, path.basename(storedName)), buffer);

  return {
    storedName,
    mimeType,
    sizeBytes: buffer.length,
  };
}

export async function readStoredImage(storedName: string): Promise<Buffer | null> {
  const safeName = path.basename(storedName);
  try {
    return await fs.readFile(path.join(getUploadRootDir(), safeName));
  } catch {
    return null;
  }
}
