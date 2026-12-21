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

export function assertSameOrigin(request: Request) {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const origin = request.headers.get("origin");
  if (!origin) return;

  const host = request.headers.get("host");
  const expectedBase = process.env.APP_BASE_URL || (host ? `http://${host}` : "");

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
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}
