"use client";

import * as React from "react";
import Link from "next/link";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { authClient } from "@/server/auth/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setSent(true);
    } catch {
      setError("Không thể gửi yêu cầu. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
      <div className="w-full max-w-md rounded border border-[#E4DDD0] bg-[#FFFDF9] p-6 sm:p-8">
        <GradaWordmark href="/login" />
        <h1 className="mt-5 font-editorial text-2xl font-semibold text-[#1A1918]">
          Quên mật khẩu
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Nhập email của bạn để nhận liên kết đặt lại mật khẩu (dùng 1 lần).
        </p>

        {sent ? (
          <div className="mt-5 rounded border border-[#2D6A4F]/40 bg-[#E8F3EC] p-4 text-sm text-[#1A1918]">
            Nếu địa chỉ email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi qua
            email.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {error ? <p className="text-xs text-[#B9382C]">{error}</p> : null}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Đang gửi..." : "Gửi liên kết đặt lại"}
            </Button>
          </form>
        )}

        <div className="mt-5 border-t border-[#E4DDD0] pt-4 text-center">
          <Link href="/login" className="text-sm font-medium text-[#0F3D3E] hover:underline">
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    </main>
  );
}
