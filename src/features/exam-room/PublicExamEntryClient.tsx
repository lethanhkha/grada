"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Clock, FileText, Lock, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Input } from "@/components/ui/Input";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type PublicExamInfo = {
  assignmentId: string;
  title: string;
  shareCode: string;
  allowGuest: boolean;
  openAt: string;
  closeAt: string;
  durationMinutes: number;
  maxAttempts: number;
  questionCount: number;
  totalPoints: number;
  teacherName: string;
  className: string | null;
  isOpen: boolean;
};

export function PublicExamEntryClient() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const router = useRouter();

  const [exam, setExam] = React.useState<PublicExamInfo | null>(null);
  const [currentUser, setCurrentUser] = React.useState<{
    id: string;
    name: string;
    role: string;
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [guestName, setGuestName] = React.useState("");
  const [guestNote, setGuestNote] = React.useState("");
  const [acceptedLegal, setAcceptedLegal] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);
  const startingRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/public/exams/${shareCode}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tìm thấy bài thi.");
        return;
      }
      setExam(data.exam);
      setCurrentUser(data.currentUser ?? null);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [shareCode]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (startingRef.current) return;
    if (!currentUser && !acceptedLegal) {
      setStartError("Vui lòng đồng ý với Chính sách Bảo mật và Điều khoản Sử dụng trước khi bắt đầu.");
      return;
    }
    startingRef.current = true;
    setStartError(null);
    setStarting(true);
    let navigating = false;
    try {
      const res = await fetch(`/api/v1/public/exams/${shareCode}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          currentUser
            ? {}
            : {
                guestName: guestName.trim(),
                guestNote: guestNote.trim() || undefined,
                acceptedLegal: true,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data?.error?.message || "Không thể bắt đầu làm bài.");
        return;
      }
      navigating = true;
      router.push(`/student/exam/${data.attemptId}`);
    } catch {
      setStartError("Lỗi kết nối phòng thi.");
    } finally {
      if (!navigating) {
        startingRef.current = false;
        setStarting(false);
      }
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-paper-canvas px-4 py-10">
      <ThemeToggle variant="icon" className="fixed right-4 top-4 z-30" />
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <GradaWordmark href="/" />
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error || !exam ? (
          <ErrorState message={error || "Không tìm thấy bài thi."} onRetry={load} />
        ) : (
          <div className="animate-paper-settle rounded border border-paper-rule border-t-2 border-t-accent-teal bg-paper-sheet p-5 sm:p-8 space-y-5">
            <div>
              <p className="font-mono-num text-xs font-medium text-accent-teal">
                MÃ ĐỀ THI · {exam.shareCode}
              </p>
              <h1 className="mt-1.5 font-editorial text-xl sm:text-2xl font-semibold text-ink-primary">
                {exam.title}
              </h1>
              <p className="mt-1 text-xs text-ink-secondary">
                Giảng viên: <strong className="text-ink-primary">{exam.teacherName}</strong>
                {exam.className ? ` · Lớp: ${exam.className}` : ""}
              </p>
            </div>

            <div className="grid grid-cols-3 divide-x divide-paper-rule rounded border border-paper-rule bg-paper-canvas py-2.5 text-center">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Thời lượng
                </p>
                <p className="font-mono-num mt-0.5 flex items-center justify-center gap-1 text-sm font-semibold text-ink-primary">
                  <Clock className="h-3.5 w-3.5 text-accent-teal" />
                  {exam.durationMinutes}p
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Số câu
                </p>
                <p className="font-mono-num mt-0.5 flex items-center justify-center gap-1 text-sm font-semibold text-ink-primary">
                  <FileText className="h-3.5 w-3.5 text-accent-teal" />
                  {exam.questionCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                  Số lượt
                </p>
                <p className="font-mono-num mt-0.5 text-sm font-semibold text-ink-primary">
                  {exam.maxAttempts === 0 ? "Không giới hạn" : `${exam.maxAttempts} lượt`}
                </p>
              </div>
            </div>

            {!exam.isOpen ? (
              <div className="rounded border border-accent-red/40 bg-accent-red-tint p-4 text-center text-xs text-accent-red">
                Bài thi hiện chưa mở hoặc đã hết thời gian làm bài.
              </div>
            ) : currentUser ? (
              <form onSubmit={handleStart} className="space-y-4">
                <div className="flex items-center gap-2 rounded border border-paper-rule bg-accent-teal-tint/50 px-3.5 py-2.5 text-xs text-accent-teal">
                  <UserCheck className="h-4 w-4 shrink-0" />
                  <span>
                    Đang đăng nhập với tên: <strong>{currentUser.name}</strong>
                  </span>
                </div>

                {startError ? (
                  <p className="text-xs font-medium text-accent-red">{startError}</p>
                ) : null}

                <Button type="submit" disabled={starting} className="w-full">
                  {starting ? "Đang vào phòng thi..." : "Bắt đầu làm bài ngay"}
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <div className="text-center">
                  <Link
                    href="/student"
                    className="text-xs font-medium text-ink-secondary hover:text-accent-teal hover:underline"
                  >
                    ← Quay lại trang học sinh
                  </Link>
                </div>
              </form>
            ) : exam.allowGuest ? (
              <form onSubmit={handleStart} className="space-y-3.5">
                <Input
                  label="Họ và tên của bạn"
                  placeholder="Ví dụ: Lê Minh Quân"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
                <Input
                  label="Lớp / Mã sinh viên (tùy chọn)"
                  placeholder="Ví dụ: DHKTPM18A - 22651021"
                  value={guestNote}
                  onChange={(e) => setGuestNote(e.target.value)}
                  maxLength={40}
                />

                <label className="flex items-start gap-2.5 rounded border border-paper-rule bg-paper-canvas px-3 py-2.5 text-xs leading-relaxed text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedLegal}
                    onChange={(e) => setAcceptedLegal(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-paper-strong accent-accent-teal cursor-pointer"
                    required
                  />
                  <span>
                    Tôi đồng ý với{" "}
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="font-medium text-accent-teal hover:underline"
                    >
                      Chính sách Bảo mật
                    </Link>{" "}
                    và{" "}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="font-medium text-accent-teal hover:underline"
                    >
                      Điều khoản Sử dụng
                    </Link>{" "}
                    để lưu họ tên và bài làm phục vụ chấm điểm.
                  </span>
                </label>

                {startError ? (
                  <p className="text-xs font-medium text-accent-red">{startError}</p>
                ) : null}

                <Button type="submit" disabled={starting} className="w-full">
                  {starting ? "Đang tạo phiên thi..." : "Vào làm bài ngay (không cần tài khoản)"}
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <p className="text-center text-xs text-ink-secondary">
                  Đã có tài khoản?{" "}
                  <Link
                    href={`/login?next=/exam/${exam.shareCode}`}
                    className="font-medium text-accent-teal hover:underline"
                  >
                    Đăng nhập để lưu vào lịch sử
                  </Link>
                </p>
              </form>
            ) : (
              <div className="space-y-3 text-center">
                <div className="flex items-center justify-center gap-2 rounded border border-paper-rule bg-paper-canvas px-4 py-3 text-xs text-ink-secondary">
                  <Lock className="h-4 w-4 text-accent-teal" />
                  <span>Bài thi này yêu cầu đăng nhập tài khoản Grada trước khi làm bài.</span>
                </div>
                <Link href={`/login?next=/exam/${exam.shareCode}`} className="block">
                  <Button className="w-full">
                    Đăng nhập để làm bài
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
