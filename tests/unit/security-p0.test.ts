import { afterEach, describe, expect, it } from "vitest";
import { getAuthSecret } from "@/server/auth/auth";
import { getGuestTokenSecret } from "@/server/auth/guestToken";
import {
  assertSameOrigin,
  escapeHtml,
  getClientIp,
} from "@/server/http/response";
import {
  MAX_MEMORY_RATE_LIMIT_KEYS,
  checkRateLimit,
  clearMemoryRateLimits,
  getMemoryRateLimitSize,
} from "@/server/rate-limit";

describe("Security P0 Hardening", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    clearMemoryRateLimits();
  });

  it("escapeHtml thoát toàn bộ ký tự HTML nguy hiểm trong tên người dùng", () => {
    const raw = `<script>alert("xss")</script> & 'test'`;
    expect(escapeHtml(raw)).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;"
    );
  });

  it("getClientIp ưu tiên cf-connecting-ip > x-real-ip và không tin x-forwarded-for khi chưa bật TRUST_PROXY", () => {
    delete process.env.TRUST_PROXY;

    const spoofed = new Request("http://localhost:3000/api/v1/health", {
      headers: { "x-forwarded-for": "1.2.3.4" },
    });
    expect(getClientIp(spoofed)).toBe("127.0.0.1");

    const fromRealIp = new Request("http://localhost:3000/api/v1/health", {
      headers: { "x-real-ip": "10.0.0.5", "x-forwarded-for": "1.2.3.4" },
    });
    expect(getClientIp(fromRealIp)).toBe("10.0.0.5");

    const fromCf = new Request("http://localhost:3000/api/v1/health", {
      headers: {
        "cf-connecting-ip": "203.0.113.9",
        "x-real-ip": "10.0.0.5",
        "x-forwarded-for": "1.2.3.4",
      },
    });
    expect(getClientIp(fromCf)).toBe("203.0.113.9");

    process.env.TRUST_PROXY = "true";
    expect(getClientIp(spoofed)).toBe("1.2.3.4");
  });

  it("assertSameOrigin chặn Sec-Fetch-Site cross-site, Origin lạ và Referer lạ", () => {
    const crossSite = new Request("http://localhost:3000/api/v1/profile", {
      method: "DELETE",
      headers: {
        host: "localhost:3000",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(() => assertSameOrigin(crossSite)).toThrow(/xuyên trang|FORBIDDEN/i);

    const badOrigin = new Request("http://localhost:3000/api/v1/profile", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(badOrigin)).toThrow(/Origin/i);

    const badReferer = new Request("http://localhost:3000/api/v1/profile", {
      method: "PATCH",
      headers: {
        host: "localhost:3000",
        referer: "https://evil.example.com/phish",
      },
    });
    expect(() => assertSameOrigin(badReferer)).toThrow(/Referer/i);

    const validSameOrigin = new Request("http://localhost:3000/api/v1/profile", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(() => assertSameOrigin(validSameOrigin)).not.toThrow();
  });

  it("memoryStore rate-limit không vượt quá MAX_MEMORY_RATE_LIMIT_KEYS khi bị flood nhiều key", async () => {
    for (let i = 0; i < MAX_MEMORY_RATE_LIMIT_KEYS + 25; i += 1) {
      await checkRateLimit({
        key: `flood-${i}`,
        limit: 5,
        windowSeconds: 60,
      });
    }
    expect(getMemoryRateLimitSize()).toBeLessThanOrEqual(MAX_MEMORY_RATE_LIMIT_KEYS);
  });

  it("fail-closed khi thiếu BETTER_AUTH_SECRET hoặc quá ngắn ở môi trường production", () => {
    const env = process.env as Record<string, string | undefined>;
    env.NODE_ENV = "production";
    delete env.BETTER_AUTH_SECRET;
    expect(() => getAuthSecret()).toThrow(/BETTER_AUTH_SECRET/);
    expect(() => getGuestTokenSecret()).toThrow(/BETTER_AUTH_SECRET/);

    env.BETTER_AUTH_SECRET = "too-short-secret";
    expect(() => getAuthSecret()).toThrow(/BETTER_AUTH_SECRET/);
    expect(() => getGuestTokenSecret()).toThrow(/BETTER_AUTH_SECRET/);

    env.BETTER_AUTH_SECRET = "a-very-strong-production-secret-at-least-32-chars";
    expect(getAuthSecret()).toBe(env.BETTER_AUTH_SECRET);
    expect(getGuestTokenSecret()).toBe(env.BETTER_AUTH_SECRET);
  });
});
