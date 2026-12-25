import { NextResponse, type NextRequest } from "next/server";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function middleware(request: NextRequest) {
  if (!MUTATION_METHODS.has(request.method.toUpperCase())) {
    return NextResponse.next();
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "Yêu cầu xuyên trang không hợp lệ.",
        },
      },
      { status: 403 }
    );
  }

  const host = request.headers.get("host");
  const expectedBase = process.env.APP_BASE_URL || (host ? `http://${host}` : "");

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = expectedBase ? new URL(expectedBase).host : host;
      if (expectedHost && originHost !== expectedHost) {
        return NextResponse.json(
          {
            error: {
              code: "FORBIDDEN",
              message: "Yêu cầu không hợp lệ (Origin mismatch).",
            },
          },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "Origin không hợp lệ.",
          },
        },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      const expectedHost = expectedBase ? new URL(expectedBase).host : host;
      if (expectedHost && refererHost !== expectedHost) {
        return NextResponse.json(
          {
            error: {
              code: "FORBIDDEN",
              message: "Yêu cầu không hợp lệ (Referer mismatch).",
            },
          },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "Referer không hợp lệ.",
          },
        },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
