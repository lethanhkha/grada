import { describe, expect, it } from "vitest";
import { signGuestToken, verifyGuestToken } from "@/server/auth/guestToken";
import { createAssignmentSchema } from "@/server/schemas/examSchema";

describe("Guest Token & Unlimited Attempts", () => {
  it("ký và xác thực guestToken hợp lệ, từ chối token bị sửa hoặc hết hạn", () => {
    const token = signGuestToken("user-guest-123", 3600);
    expect(verifyGuestToken(token)).toBe("user-guest-123");

    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifyGuestToken(tampered)).toBeNull();

    const expired = signGuestToken("user-guest-123", -10);
    expect(verifyGuestToken(expired)).toBeNull();
  });

  it("chấp nhận maxAttempts = 0 (không giới hạn) và link thi không cần classId", () => {
    const now = new Date();
    const later = new Date(now.getTime() + 3600_000);
    const parsed = createAssignmentSchema.parse({
      classId: null,
      revisionId: "rev-1",
      title: "Pretest công khai",
      openAt: now.toISOString(),
      closeAt: later.toISOString(),
      durationMinutes: 45,
      maxAttempts: 0,
      allowGuest: true,
    });
    expect(parsed.maxAttempts).toBe(0);
    expect(parsed.allowGuest).toBe(true);
    expect(parsed.classId).toBeNull();
  });
});
