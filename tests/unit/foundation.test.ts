import { describe, expect, it, beforeEach } from "vitest";
import { AppError } from "@/server/http/errors";
import { assertSameOrigin, jsonError } from "@/server/http/response";
import { checkRateLimit, clearMemoryRateLimits } from "@/server/rate-limit";

describe("Bước 0 — Foundation Security & Envelope", () => {
  beforeEach(() => {
    clearMemoryRateLimits();
  });

  it("TC-05: rate-limit chặn khi vượt ngưỡng và trả 429 RATE_LIMITED", async () => {
    for (let i = 0; i < 3; i++) {
      await checkRateLimit({ key: "test-login", limit: 3, windowSeconds: 60 });
    }
    await expect(
      checkRateLimit({ key: "test-login", limit: 3, windowSeconds: 60 })
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });

  it("chuẩn hóa lỗi AppError và đặt Cache-Control: no-store", async () => {
    const res = jsonError(new AppError("FORBIDDEN", "Không có quyền.", 403));
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
    expect(body.error.requestId).toBeTruthy();
  });

  it("chặn request mutation có Origin khác host (CSRF protection)", () => {
    const req = new Request("http://localhost:3000/api/v1/classes", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(req)).toThrowError(AppError);
  });
});
