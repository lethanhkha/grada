"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { authClient } from "@/server/auth/client";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError("Mật khẩu mới phải có ít nhất 10 ký tự.");
      return;
    }
    if (password !== confirm) {
      setError("Mật khẩu nhập lại chưa khớp.");
      return;
    }
    if (!token) {
      setError("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (res.error) {
        setError("Liên kết đã hết hạn hoặc không hợp lệ.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/login"), 1500);
    } catch {
      setError("Không thể đặt lại mật khẩu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-canvas px-4">
      <div className="w-full max-w-md rounded border border-paper-rule bg-paper-sheet p-6 sm:p-8">
        <GradaWordmark href="/login" />
        <h1 className="mt-5 font-editorial text-2xl font-semibold text-ink-primary">
          Đặt lại mật khẩu
        </h1>

        {done ? (
          <div className="mt-5 rounded border border-status-save/40 bg-status-save-tint p-4 text-sm text-ink-primary">
            Đặt lại mật khẩu thành công. Đang chuyển về trang đăng nhập...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Mật khẩu mới (tối thiểu 10 ký tự)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Input
              label="Nhập lại mật khẩu mới"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            {error ? <p className="text-xs text-accent-red">{error}</p> : null}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
            </Button>
          </form>
        )}

        <div className="mt-5 border-t border-paper-rule pt-4 text-center">
          <Link href="/login" className="text-sm font-medium text-accent-teal hover:underline">
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-paper-canvas" />}>
      <ResetPasswordInner />
    </React.Suspense>
  );
}
