import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prisma } from "@/lib/prisma";
import { escapeHtml, getClientIpFromHeaders } from "@/server/http/response";
import { sendEmail } from "@/server/mail/resend";
import { checkRateLimit } from "@/server/rate-limit";

const allowedSignupRoles = new Set(["STUDENT", "TEACHER"]);

export function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (process.env.NODE_ENV === "production" && !isBuildPhase) {
    if (!secret || secret.length < 32) {
      throw new Error("BETTER_AUTH_SECRET phải được cấu hình (tối thiểu 32 ký tự) ở môi trường production.");
    }
    return secret;
  }
  return secret || "dev-only-secret-change-in-production-32ch";
}

export function resolveOAuthDefaultRole(): "STUDENT" {
  return "STUDENT";
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: getAuthSecret(),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: false,
    async sendResetPassword({ user, url }) {
      await sendEmail({
        to: user.email,
        subject: "Grada — Đặt lại mật khẩu tài khoản",
        html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1A1918">
          <h2>Đặt lại mật khẩu Grada</h2>
          <p>Xin chào ${escapeHtml(user.name || "bạn")},</p>
          <p>Nhấn vào liên kết bên dưới để đặt lại mật khẩu (hết hạn sau 1 giờ, dùng 1 lần):</p>
          <p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#0F3D3E;color:#fff;text-decoration:none;border-radius:4px">Đặt lại mật khẩu</a></p>
          <p style="color:#57534E;font-size:13px">Nếu bạn không yêu cầu thao tác này, vui lòng bỏ qua email.</p>
        </div>`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendEmail({
        to: user.email,
        subject: "Grada — Xác minh địa chỉ email",
        html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1A1918">
          <h2>Xác minh email tại Grada</h2>
          <p>Xin chào ${escapeHtml(user.name || "bạn")},</p>
          <p>Vui lòng xác minh địa chỉ email của bạn để hoàn tất bảo mật tài khoản:</p>
          <p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#0F3D3E;color:#fff;text-decoration:none;border-radius:4px">Xác minh email</a></p>
        </div>`,
      });
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            mapProfileToUser: () => ({
              role: resolveOAuthDefaultRole(),
            }),
          },
        }
      : undefined,
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "STUDENT",
        input: true,
      },
      isLocked: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path || "";
      if (path.startsWith("/sign-in") || path.startsWith("/sign-up") || path.startsWith("/forget-password")) {
        const ip = getClientIpFromHeaders(ctx.headers);
        await checkRateLimit({
          key: `auth:${path}:${ip}`,
          limit: 20,
          windowSeconds: 60,
          message: "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau 1 phút.",
        });
      }

      if (path === "/sign-up/email") {
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        const requestedRole = typeof body.role === "string" ? body.role.toUpperCase() : "STUDENT";
        if (!allowedSignupRoles.has(requestedRole)) {
          throw new APIError("BAD_REQUEST", {
            message: "Vai trò đăng ký chỉ chấp nhận Học sinh hoặc Giảng viên.",
          });
        }
        ctx.body = { ...body, role: requestedRole };
      }

      if (path.startsWith("/sign-in/social") || path.startsWith("/callback/")) {
        if (ctx.body && typeof ctx.body === "object") {
          const sanitized = { ...(ctx.body as Record<string, unknown>) };
          delete sanitized.role;
          delete sanitized.isLocked;
          ctx.body = sanitized;
        }
      }

      if (path === "/update-user") {
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        if ("role" in body || "isLocked" in body) {
          throw new APIError("FORBIDDEN", {
            message: "Không được phép tự thay đổi vai trò hoặc trạng thái khóa.",
          });
        }
      }
    }),
  },
});

export type AuthSession = typeof auth.$Infer.Session;
