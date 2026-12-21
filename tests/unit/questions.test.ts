import { describe, expect, it, vi } from "vitest";
import { Role } from "@prisma/client";
import { sanitizeQuestionHtml } from "@/server/lib/sanitize";
import { detectImageMagicBytes, saveValidatedImage } from "@/server/storage/uploadStorage";
import { questionService } from "@/server/services/questionService";
import { questionRepository } from "@/server/repositories/questionRepository";

describe("Slice 2 — Ngân hàng câu hỏi & Bảo mật tải tệp", () => {
  it("TC-14: sanitize loại bỏ script và onerror XSS", () => {
    const dirty =
      '<p>Tính $x^2$</p><script>alert(1)</script><img src="https://x.com/a.png" onerror="alert(2)">';
    const clean = sanitizeQuestionHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror");
    expect(clean).toContain("<p>Tính $x^2$</p>");
  });

  it("TC-13: kiểm tra magic bytes chặn file giả đuôi .png", async () => {
    const fakePng = Buffer.from("<svg onload=alert(1)></svg>", "utf8");
    expect(detectImageMagicBytes(fakePng)).toBeNull();
    await expect(saveValidatedImage(fakePng)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });

    const realPngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectImageMagicBytes(realPngHeader)).toBe("image/png");
  });

  it("TC-15: chặn học sinh và giảng viên khác sửa/xóa câu hỏi (IDOR)", async () => {
    const student = {
      id: "stu-1",
      email: "s@grada.vn",
      name: "Võ Thanh Hằng",
      role: Role.STUDENT,
      emailVerified: true,
    };
    await expect(
      questionService.listQuestions(student, {})
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const teacherB = {
      id: "tea-b",
      email: "tb@grada.vn",
      name: "GV B",
      role: Role.TEACHER,
      emailVerified: true,
    };
    vi.spyOn(questionRepository, "archiveOwned").mockResolvedValue(false);
    await expect(
      questionService.deleteQuestion(teacherB, "q-of-teacher-a")
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
