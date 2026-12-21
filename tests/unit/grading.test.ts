import { describe, expect, it } from "vitest";
import { ResultVisibility } from "@prisma/client";
import { buildCsv, sanitizeCsvCell } from "@/server/lib/csv";
import { canViewCorrectAnswers } from "@/server/services/gradingService";

describe("Slice 6 — Chấm bút đỏ, Visibility Policy & CSV Security", () => {
  it("TC-37: sanitizeCsvCell chặn CSV injection (=, +, -, @)", () => {
    expect(sanitizeCsvCell("=cmd|' /C calc'!A0")).toBe("\"'=cmd|' /C calc'!A0\"");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("\"'+SUM(A1:A2)\"");
    expect(sanitizeCsvCell("-1+1")).toBe("\"'-1+1\"");
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe("\"'@SUM(1,2)\"");

    const csv = buildCsv(["Họ tên", "Điểm"], [["=1+1", 9.5]]);
    expect(csv).toContain("\"'=1+1\"");
  });

  it("TC-35: canViewCorrectAnswers tuân thủ chặt chính sách hiển thị đáp án", () => {
    const closeAt = new Date("2026-12-21T12:00:00Z");
    const beforeClose = new Date("2026-12-21T11:00:00Z");
    const afterClose = new Date("2026-12-21T13:00:00Z");

    expect(canViewCorrectAnswers(ResultVisibility.IMMEDIATE, closeAt, beforeClose)).toBe(true);
    expect(canViewCorrectAnswers(ResultVisibility.AFTER_CLOSE, closeAt, beforeClose)).toBe(false);
    expect(canViewCorrectAnswers(ResultVisibility.AFTER_CLOSE, closeAt, afterClose)).toBe(true);
    expect(canViewCorrectAnswers(ResultVisibility.NEVER, closeAt, afterClose)).toBe(false);
  });
});
