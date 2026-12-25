import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export function jsonError(err: unknown) {
  const requestId = crypto.randomUUID();

  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          requestId,
        },
      },
      { status: err.status, headers: NO_STORE_HEADERS }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: err.errors[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.",
          requestId,
        },
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  console.error("[API_ERROR]", requestId, err instanceof Error ? err.message : "Unknown error");
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
        requestId,
      },
    },
    { status: 500, headers: NO_STORE_HEADERS }
  );
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function assertSameOrigin(request: Request) {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    throw new AppError("FORBIDDEN", "Yêu cầu xuyên trang không hợp lệ.", 403);
  }

  const host = request.headers.get("host");
  const expectedBase = process.env.APP_BASE_URL || (host ? `http://${host}` : "");

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = expectedBase ? new URL(expectedBase).host : host;
      if (expectedHost && originHost !== expectedHost) {
        throw new AppError("FORBIDDEN", "Yêu cầu không hợp lệ (Origin mismatch).", 403);
      }
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError("FORBIDDEN", "Origin không hợp lệ.", 403);
    }
    return;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      const expectedHost = expectedBase ? new URL(expectedBase).host : host;
      if (expectedHost && refererHost !== expectedHost) {
        throw new AppError("FORBIDDEN", "Yêu cầu không hợp lệ (Referer mismatch).", 403);
      }
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError("FORBIDDEN", "Referer không hợp lệ.", 403);
    }
  }
}

export function getClientIpFromHeaders(headers?: Headers | null): string {
  if (!headers) return "127.0.0.1";

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  if (process.env.TRUST_PROXY === "true") {
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0]?.trim() || "127.0.0.1";
    }
  }

  return "127.0.0.1";
}

export function getClientIp(request: Request): string {
  return getClientIpFromHeaders(request.headers);
}
