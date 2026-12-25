"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, FileCheck2, PenLine, ShieldCheck } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FAST_TRANSITION, PAPER_TRANSITION, TAB_SPRING } from "@/lib/motion";
import { PRIVACY_POLICY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { authClient, signIn, signUp } from "@/server/auth/client";

function AuthFormInner({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";

  const [mode, setMode] = React.useState<"login" | "register">(initialMode);
  const [role, setRole] = React.useState<"STUDENT" | "TEACHER">("STUDENT");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [acceptedLegal, setAcceptedLegal] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError("Email hoặc mật khẩu không đúng.");
          return;
        }
        router.push(nextUrl);
        router.refresh();
      } else {
        if (password.length < 10) {
          setError("Mật khẩu phải có ít nhất 10 ký tự.");
          return;
        }
        if (!acceptedLegal) {
          setError("Vui lòng đồng ý với Điều khoản Sử dụng và Chính sách Bảo mật trước khi đăng ký.");
          return;
        }
        const res = await signUp.email({
          email: email.trim(),
          password,
          name: name.trim(),
          // @ts-expect-error Better Auth additionalFields
          role,
        });
        if (res.error) {
          setError(res.error.message || "Không thể đăng ký tài khoản. Vui lòng kiểm tra lại.");
          return;
        }
        await fetch("/api/v1/consents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            policyVersion: PRIVACY_POLICY_VERSION,
            termsVersion: TERMS_VERSION,
            purpose: "CORE_SERVICE",
            method: "REGISTER_FORM",
          }),
        }).catch(() => {});
        router.push(nextUrl === "/" ? (role === "TEACHER" ? "/teacher" : "/student") : nextUrl);
        router.refresh();
      }
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: nextUrl,
      });
    } catch {
      setError("Đăng nhập Google chưa được cấu hình hoặc tạm gián đoạn.");
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-paper-canvas px-4 py-10">
      <ThemeToggle variant="icon" className="fixed right-4 top-4 z-30" />
      <div className="grid w-full max-w-4xl grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        {/* Cột trái: Trang bìa tập đề thi học thuật */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={PAPER_TRANSITION}
          className="lg:col-span-6 lg:pr-6"
        >
          <GradaWordmark href="/" />
          <div className="my-5 h-px w-full bg-paper-rule" />
          <h1 className="font-editorial text-balance text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink-primary sm:text-3xl">
            Không gian thi cử chỉn chu như trang giấy thật.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Nền tảng luyện tập và tổ chức kiểm tra trực tuyến dành cho giảng viên và học sinh.
          </p>

          <div className="paper-plate my-5 p-2">
            <img
              src="/brand/auth-cover-editorial.webp"
              alt="Tập đề thi học thuật Grada với ruy-băng xanh ngọc và dấu chấm đỏ"
              loading="eager"
              decoding="async"
              className="editorial-illustration aspect-[3/2] w-full rounded object-cover"
            />
          </div>

          <ul className="mt-6 space-y-3 text-sm text-ink-primary">
            <li className="flex items-start gap-2.5">
              <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-teal" strokeWidth={1.75} />
              <span>Soạn ngân hàng câu hỏi, trộn đề theo từng lượt làm bài</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-teal" strokeWidth={1.75} />
              <span>Phòng thi phiếu tô OMR tập trung, tự lưu và bảo mật đáp án</span>
            </li>
            <li className="flex items-start gap-2.5">
              <PenLine className="mt-0.5 h-4 w-4 shrink-0 text-accent-red" strokeWidth={1.75} />
              <span>Chấm tự luận bút đỏ trên bài làm & thống kê điểm tức thì</span>
            </li>
          </ul>
        </m.section>

        {/* Cột phải: Thẻ giấy form #FFFDF9 */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...PAPER_TRANSITION, delay: 0.06 }}
          className="lg:col-span-6"
        >
          <div className="rounded border border-paper-rule bg-paper-sheet p-6 sm:p-8">
            <div className="mb-6 flex border-b border-paper-rule">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`relative flex-1 pb-3 text-sm font-medium transition-colors duration-150 cursor-pointer ${
                  mode === "login"
                    ? "text-accent-teal"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                Đăng nhập
                {mode === "login" ? (
                  <m.span
                    layoutId="auth-tab-underline"
                    transition={TAB_SPRING}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                  />
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`relative flex-1 pb-3 text-sm font-medium transition-colors duration-150 cursor-pointer ${
                  mode === "register"
                    ? "text-accent-teal"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                Đăng ký
                {mode === "register" ? (
                  <m.span
                    layoutId="auth-tab-underline"
                    transition={TAB_SPRING}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                  />
                ) : null}
              </button>
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={handleGoogle}
              className="w-full"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.2c-.2-.7-.4-1.5-.4-2.2s.1-1.5.4-2.2V6.7H1.3C.5 8.3 0 10.1 0 12s.5 3.7 1.3 5.3l4-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.7l4 3.1c.9-2.9 3.6-5 6.7-5z"
                />
              </svg>
              Tiếp tục với Google
            </Button>
            <p className="mt-2 text-center text-xs text-ink-secondary">
              Tài khoản Google mới tạo sẽ mặc định là Sinh viên / Học sinh. Giảng viên vui lòng đăng ký bằng email.
            </p>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-paper-rule" />
              <span className="text-xs text-ink-muted">Hoặc dùng email</span>
              <div className="h-px flex-1 bg-paper-rule" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" ? (
                <>
                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-ink-primary">
                      Bạn là
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { value: "STUDENT", label: "Học sinh" },
                          { value: "TEACHER", label: "Giảng viên" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setRole(opt.value)}
                          className={`flex items-center justify-between rounded border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            role === opt.value
                              ? "border-accent-teal bg-accent-teal-tint text-accent-teal"
                              : "border-paper-rule bg-paper-canvas text-ink-secondary hover:border-paper-strong"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {role === opt.value ? (
                            <Check className="h-4 w-4" strokeWidth={2} />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Input
                    label="Họ và tên"
                    name="name"
                    placeholder="Ví dụ: Võ Thanh Hằng"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </>
              ) : null}

              <Input
                label="Email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="ten@truonghoc.edu.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Input
                label="Mật khẩu"
                type="password"
                name="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "register" ? "Tối thiểu 10 ký tự" : "••••••••••"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              {mode === "login" ? (
                <div className="flex justify-end">
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-accent-teal hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
              ) : (
                <label className="flex items-start gap-2.5 rounded border border-paper-rule bg-paper-canvas px-3 py-2.5 text-xs leading-relaxed text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedLegal}
                    onChange={(e) => setAcceptedLegal(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-paper-strong accent-accent-teal cursor-pointer"
                    required
                  />
                  <span>
                    Tôi đã đọc, hiểu và đồng ý với{" "}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="font-medium text-accent-teal hover:underline"
                    >
                      Điều khoản Sử dụng
                    </Link>{" "}
                    và{" "}
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="font-medium text-accent-teal hover:underline"
                    >
                      Chính sách Bảo mật Dữ liệu Cá nhân
                    </Link>{" "}
                    của Grada.
                  </span>
                </label>
              )}

              <AnimatePresence>
                {error ? (
                  <m.div
                    key={error}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={FAST_TRANSITION}
                    role="alert"
                    className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red"
                  >
                    {error}
                  </m.div>
                ) : null}
              </AnimatePresence>

              <Button type="submit" disabled={loading} className="w-full">
                {loading
                  ? "Đang xử lý..."
                  : mode === "login"
                  ? "Đăng nhập"
                  : "Tạo tài khoản"}
              </Button>
            </form>

            <div className="mt-5 border-t border-paper-rule pt-4 text-center text-[11px] leading-relaxed text-ink-muted">
              <p>Hệ thống phục vụ mục đích học tập &amp; kiểm tra trực tuyến.</p>
              <p className="mt-1 space-x-2">
                <Link href="/privacy" className="text-ink-secondary hover:text-accent-teal hover:underline">
                  Chính sách Bảo mật
                </Link>
                <span>·</span>
                <Link href="/terms" className="text-ink-secondary hover:text-accent-teal hover:underline">
                  Điều khoản Sử dụng
                </Link>
              </p>
            </div>
          </div>
        </m.section>
      </div>
    </main>
  );
}

export function AuthScreen({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-paper-canvas text-sm text-ink-secondary">
          Đang tải...
        </div>
      }
    >
      <AuthFormInner initialMode={initialMode} />
    </React.Suspense>
  );
}
