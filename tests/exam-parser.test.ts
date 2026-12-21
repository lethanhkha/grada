import fs from "node:fs";
import path from "node:path";
import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import {
  choiceToEditableText,
  distributePointsByType,
  distributePointsEvenly,
  parseExamHtml,
  parseExamText,
  serializeDraftToText,
} from "@/lib/exam-parser";
import { resolveOAuthDefaultRole } from "@/server/auth/auth";
import { sanitizeChoiceContent } from "@/server/lib/sanitize";

describe("Google OAuth Default Role", () => {
  it("luôn mặc định là STUDENT cho tài khoản Google mới", () => {
    expect(resolveOAuthDefaultRole()).toBe("STUDENT");
  });
});

describe("Exam Parser (Grada format)", () => {
  it("nhận diện đủ 4 dạng câu hỏi, điểm (0.5đ), Lời giải và công thức KaTeX", () => {
    const raw = `
Câu 1: Biểu thức định luật II Newton với $m$ và $F$? (0.5đ)
*A. $F = m \\cdot a$
B. $F = m / a$
C. $F = a / m$
D. $F = m + a$
Lời giải: Theo định luật II Newton: $F = m \\cdot a$.

Câu 2: Thủ đô Việt Nam là đâu?
A. TP. Hồ Chí Minh    B. Hà Nội    C. Đà Nẵng    D. Hải Phòng
Đáp án: B

Câu 3: [Nhiều đáp án] Chọn các số nguyên tố:
*A. 2
B. 4
*C. 7
D. 9

Câu 4: Trái Đất quay quanh Mặt Trời.
*A. Đúng
B. Sai

Câu 5: [Tự luận] Trình bày khái niệm động lượng. (2đ)
`;
    const result = parseExamText(raw, { defaultTopic: "Vật lý" });
    expect(result.globalWarnings).toHaveLength(0);
    expect(result.questions).toHaveLength(5);

    expect(result.questions[0].type).toBe("SINGLE_CHOICE");
    expect(result.questions[0].points).toBe(0.5);
    expect(result.questions[0].choices[0].isCorrect).toBe(true);
    expect(result.questions[0].explanation).toContain("Newton");

    expect(result.questions[1].type).toBe("SINGLE_CHOICE");
    expect(result.questions[1].choices).toHaveLength(4);
    expect(result.questions[1].choices[1].isCorrect).toBe(true);

    expect(result.questions[2].type).toBe("MULTIPLE_CHOICE");
    expect(result.questions[2].choices.filter((c) => c.isCorrect)).toHaveLength(2);

    expect(result.questions[3].type).toBe("TRUE_FALSE");
    expect(result.questions[3].choices[0].isCorrect).toBe(true);

    expect(result.questions[4].type).toBe("ESSAY");
    expect(result.questions[4].points).toBe(2);
    expect(result.questions.every((q) => q.warnings.length === 0)).toBe(true);
  });

  it("nhận diện bảng ĐÁP ÁN ở cuối văn bản", () => {
    const raw = `
Câu 1: 1 + 1 = ?
A. 1
B. 2
C. 3
D. 4

Câu 2: Chọn số chẵn:
A. 1
B. 2
C. 3
D. 4

ĐÁP ÁN
1.B 2.B,D
`;
    const result = parseExamText(raw);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].choices[1].isCorrect).toBe(true);
    expect(result.questions[1].type).toBe("MULTIPLE_CHOICE");
    expect(result.questions[1].choices[1].isCorrect).toBe(true);
    expect(result.questions[1].choices[3].isCorrect).toBe(true);
  });

  it("nhận diện gạch chân <u>A.</u> và in đậm <strong>B.</strong> từ HTML Word, giữ <img> hợp lệ và bỏ <script>", () => {
    const html = `
      <p>Câu 1: Quan sát hình <img src="/api/v1/uploads/img-1" alt="hinh" /><script>alert(1)</script></p>
      <p><u>A.</u> Đáp án đúng bằng gạch chân</p>
      <p>B. Phương án nhiễu</p>
      <p>Câu 2: Chọn đáp án in đậm</p>
      <p>A. Sai</p>
      <p><strong>B.</strong> Đúng</p>
    `;
    const result = parseExamHtml(html);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].contentHtml).toContain("/api/v1/uploads/img-1");
    expect(result.questions[0].contentHtml).not.toContain("<script>");
    expect(result.questions[0].choices[0].isCorrect).toBe(true);
    expect(result.questions[1].choices[1].isCorrect).toBe(true);
  });

  it("báo warnings rõ ràng khi câu trắc nghiệm thiếu đáp án đúng", () => {
    const raw = `
Câu 1: Câu hỏi chưa đánh dấu đáp án đúng
A. Phương án A
B. Phương án B
`;
    const result = parseExamText(raw);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].warnings.length).toBeGreaterThan(0);
  });

  it("chia đều thang điểm 10 chính xác cho mọi số lượng câu hỏi", () => {
    for (const count of [3, 7, 15, 40]) {
      const sample = Array.from({ length: count }, (_, i) => ({
        clientId: `q-${i}`,
        type: "SINGLE_CHOICE" as const,
        topic: "Test",
        difficulty: "MEDIUM" as const,
        contentHtml: `<p>Câu ${i + 1}</p>`,
        explanation: "",
        points: 1,
        choices: [
          { id: "a", content: "A", isCorrect: true },
          { id: "b", content: "B", isCorrect: false },
        ],
        warnings: [],
      }));
      const distributed = distributePointsEvenly(sample, 10);
      const sum = Math.round(distributed.reduce((acc, q) => acc + q.points, 0) * 100) / 100;
      expect(sum).toBe(10);
    }
  });

  it("đọc chính file mẫu public/templates/grada-mau-de-thi.docx cho ra 5 câu hợp lệ", async () => {
    const docxPath = path.join(process.cwd(), "public", "templates", "grada-mau-de-thi.docx");
    const buffer = fs.readFileSync(docxPath);
    const { value: html } = await mammoth.convertToHtml({ buffer });
    const result = parseExamHtml(html);
    expect(result.questions).toHaveLength(5);
    expect(result.questions.every((q) => q.warnings.length === 0)).toBe(true);

    const roundTrip = serializeDraftToText(result.questions);
    expect(roundTrip).toContain("Câu 1:");
    expect(roundTrip).toContain("Câu 5:");
  });

  it("không báo trống khi đáp án là thẻ HTML/code như <script>, <a>, <b>, <h1>", () => {
    const raw = `
Câu 1: Inside which HTML element do we put the JavaScript?
A. <javascript>
B. <scripting>
*C. <script>
D. <js>

Câu 2: Choose the correct HTML element to define important text.
A. <a>
B. <i>
*C. <b>
D. <h1>
`;
    const result = parseExamText(raw);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].warnings).toEqual([]);
    expect(result.questions[1].warnings).toEqual([]);
    expect(sanitizeChoiceContent("<script>")).toBe("&lt;script&gt;");
    expect(sanitizeChoiceContent("<b>")).toBe("&lt;b&gt;");
  });

  it("hỗ trợ cú pháp ảnh Markdown hai chiều và chia điểm theo loại câu hỏi", () => {
    const raw = `
Câu 1: Quan sát hình sau:
![Hình minh họa](/api/v1/uploads/img-123)
*A. Đúng
B. Sai

Câu 2: [Nhiều đáp án] Chọn số chẵn:
*A. 2
B. 3
*C. 4

Câu 3: [Tự luận] Giải thích ngắn gọn.
`;
    const parsed = parseExamText(raw);
    expect(parsed.questions).toHaveLength(3);
    expect(parsed.questions[0].contentHtml).toContain('<img src="/api/v1/uploads/img-123"');

    const distributed = distributePointsByType(parsed.questions, {
      TRUE_FALSE: 2,
      MULTIPLE_CHOICE: 3,
      ESSAY: 5,
    });
    expect(distributed[0].points).toBe(2);
    expect(distributed[1].points).toBe(3);
    expect(distributed[2].points).toBe(5);

    const textOut = serializeDraftToText(distributed);
    expect(textOut).toContain("![Hình minh họa](/api/v1/uploads/img-123)");
    expect(textOut).toContain("(2đ)");
    expect(textOut).toContain("(5đ)");
  });

  it("bảo toàn đáp án chứa thẻ HTML/code khi round-trip serializeDraftToText -> parseExamText", () => {
    const raw = `
Câu 1: Inside which HTML element do we put the JavaScript?
A. <javascript>
B. <scripting>
*C. <script>
D. <js>
`;
    const firstPass = parseExamText(raw);
    expect(firstPass.questions[0].type).toBe("SINGLE_CHOICE");
    expect(firstPass.questions[0].choices.map((c) => c.content)).toEqual([
      "<javascript>",
      "<scripting>",
      "<script>",
      "<js>",
    ]);

    const serialized = serializeDraftToText(firstPass.questions);
    expect(serialized).toContain("A. <javascript>");
    expect(serialized).toContain("*C. <script>");

    const secondPass = parseExamText(serialized);
    expect(secondPass.questions[0].type).toBe("SINGLE_CHOICE");
    expect(secondPass.questions[0].choices).toHaveLength(4);
    expect(secondPass.questions[0].choices[2].content).toBe("<script>");
    expect(secondPass.questions[0].choices[2].isCorrect).toBe(true);

    expect(choiceToEditableText("Use <script> tag")).toBe("Use <script> tag");
    expect(choiceToEditableText("&lt;script&gt;")).toBe("<script>");
  });
});
