"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, LogOut, ShieldCheck, Trash2, UserRound, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DELETE_ACCOUNT_CONFIRM_TEXT } from "@/lib/legal";
import { EXIT_TRANSITION, FAST_TRANSITION, PAPER_TRANSITION, TAB_SPRING } from "@/lib/motion";
import { authClient, signOut } from "@/server/auth/client";

type ProfileDetails = {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  emailVerified: boolean;
  createdAt: string;
  hasPassword: boolean;
  stats: Array<{ label: string; value: number }>;
};

const ROLE_LABELS: Record<"STUDENT" | "TEACHER" | "ADMIN", string> = {
  STUDENT: "Học sinh",
  TEACHER: "Giảng viên",
  ADMIN: "Quản trị viên",
};

export function UserProfilePopover({
  name,
  email,
  role,
  emailVerified = false,
  placement = "bottom-right",
  triggerClassName = "",
  children,
}: {
  name: string;
  email: string;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  emailVerified?: boolean;
  placement?: "top-left" | "bottom-right";
  triggerClassName?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [showDeleteBox, setShowDeleteBox] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [desktopStyle, setDesktopStyle] = React.useState<React.CSSProperties | undefined>(
    undefined
  );

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = React.useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth < 640 || !containerRef.current) {
      setDesktopStyle(undefined);
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    if (placement === "top-left") {
      setDesktopStyle({
        bottom: Math.max(12, window.innerHeight - rect.top + 8),
        left: Math.max(12, rect.left),
      });
    } else {
      setDesktopStyle({
        top: rect.bottom + 8,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    }
  }, [placement]);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);
  const [tab, setTab] = React.useState<"profile" | "security">("profile");
  const [details, setDetails] = React.useState<ProfileDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = React.useState(false);

  const [displayName, setDisplayName] = React.useState(name);
  const [savingName, setSavingName] = React.useState(false);
  const [profileMsg, setProfileMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPw, setSavingPw] = React.useState(false);
  const [pwMsg, setPwMsg] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  React.useEffect(() => {
    setDisplayName(name);
  }, [name]);

  React.useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open || details) return;
    let active = true;
    setLoadingDetails(true);
    fetch("/api/v1/profile")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.profile) {
          setDetails(data.profile as ProfileDetails);
          setDisplayName(data.profile.name);
        }
      })
      .catch(() => {
        // Fallback to server-passed props
      })
      .finally(() => {
        if (active) setLoadingDetails(false);
      });
    return () => {
      active = false;
    };
  }, [open, details]);

  const initials = (displayName || name)
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingName(true);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({
          type: "err",
          text: data?.error?.message || "Không thể cập nhật họ tên.",
        });
        return;
      }
      setDetails((prev) => (prev ? { ...prev, name: data.profile.name } : prev));
      setProfileMsg({ type: "ok", text: "Đã lưu tên hiển thị mới." });
      router.refresh();
    } catch {
      setProfileMsg({ type: "err", text: "Lỗi kết nối máy chủ." });
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword.length < 10) {
      setPwMsg({ type: "err", text: "Mật khẩu mới phải có ít nhất 10 ký tự." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: "err", text: "Mật khẩu xác nhận không khớp." });
      return;
    }

    setSavingPw(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        setPwMsg({
          type: "err",
          text: res.error.message || "Mật khẩu hiện tại không đúng.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg({ type: "ok", text: "Đổi mật khẩu thành công." });
    } catch {
      setPwMsg({ type: "err", text: "Không thể đổi mật khẩu lúc này." });
    } finally {
      setSavingPw(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setOpen(false);
    router.push("/login");
    router.refresh();
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (deleteConfirmText.trim() !== DELETE_ACCOUNT_CONFIRM_TEXT) {
      setDeleteError(`Vui lòng nhập chính xác "${DELETE_ACCOUNT_CONFIRM_TEXT}" để xác nhận.`);
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmText: deleteConfirmText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data?.error?.message || "Không thể xóa tài khoản lúc này.");
        return;
      }
      setOpen(false);
      router.push("/login");
      router.refresh();
    } catch {
      setDeleteError("Lỗi kết nối máy chủ.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const motionOffset = placement === "top-left" ? 6 : -6;
  const verified = details?.emailVerified ?? emailVerified;
  const hasPassword = details?.hasPassword ?? true;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setProfileMsg(null);
          setPwMsg(null);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={triggerClassName}
      >
        {children}
      </button>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <>
                  <m.div
                    key="profile-mobile-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-50 bg-black/50 sm:hidden"
                  />
                  <m.div
                    ref={popoverRef}
                    key="profile-popover"
                    role="dialog"
                    aria-label="Hồ sơ người dùng"
                    style={desktopStyle}
                    initial={{ opacity: 0, y: motionOffset, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{
                      opacity: 0,
                      y: motionOffset / 2,
                      scale: 0.985,
                      transition: EXIT_TRANSITION,
                    }}
                    transition={PAPER_TRANSITION}
                    className="fixed inset-x-3 bottom-3 z-50 max-h-[85dvh] overflow-y-auto rounded border border-paper-rule bg-paper-sheet shadow-[0_12px_32px_rgba(26,25,24,0.14)] sm:inset-auto sm:w-[356px]"
                  >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-paper-rule bg-paper-canvas px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-paper-strong bg-paper-sheet text-sm font-semibold text-accent-teal">
                  {initials || "ND"}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-editorial text-base font-semibold text-ink-primary">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-ink-secondary">{email}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-accent-teal-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-teal">
                      {ROLE_LABELS[role]}
                    </span>
                    {verified ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-status-save-tint px-1.5 py-0.5 text-[10px] font-medium text-status-save">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Đã xác thực
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng cửa sổ hồ sơ"
                className="rounded p-1 text-ink-secondary transition-colors duration-150 hover:bg-paper-stone hover:text-ink-primary cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-paper-rule px-4">
              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  tab === "profile" ? "text-accent-teal" : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                <span>Hồ sơ</span>
                {tab === "profile" ? (
                  <m.span
                    layoutId="profile-popover-tab"
                    transition={TAB_SPRING}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                  />
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => setTab("security")}
                className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  tab === "security" ? "text-accent-teal" : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Bảo mật</span>
                {tab === "security" ? (
                  <m.span
                    layoutId="profile-popover-tab"
                    transition={TAB_SPRING}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                  />
                ) : null}
              </button>
            </div>

            {/* Body */}
            <div className="p-4">
              {tab === "profile" ? (
                <div className="space-y-4">
                  {loadingDetails ? (
                    <div className="paper-shimmer h-12 rounded border border-paper-rule" />
                  ) : details?.stats?.length ? (
                    <div
                      className="grid divide-x divide-paper-rule rounded border border-paper-rule bg-paper-canvas"
                      style={{
                        gridTemplateColumns: `repeat(${details.stats.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {details.stats.map((st) => (
                        <div key={st.label} className="px-2.5 py-2 text-center">
                          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
                            {st.label}
                          </p>
                          <p className="font-mono-num mt-0.5 text-base font-semibold text-ink-primary">
                            {st.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <form onSubmit={handleSaveName} className="space-y-3">
                    <Input
                      label="Họ và tên hiển thị"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      minLength={2}
                      maxLength={80}
                      required
                    />

                    <AnimatePresence>
                      {profileMsg ? (
                        <m.p
                          initial={{ opacity: 0, y: -3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={FAST_TRANSITION}
                          className={`text-xs font-medium ${
                            profileMsg.type === "ok" ? "text-status-save" : "text-accent-red"
                          }`}
                        >
                          {profileMsg.text}
                        </m.p>
                      ) : null}
                    </AnimatePresence>

                    <Button type="submit" size="sm" disabled={savingName} className="w-full">
                      {savingName ? "Đang lưu..." : "Lưu tên hiển thị"}
                    </Button>
                  </form>
                </div>
              ) : hasPassword ? (
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <Input
                    label="Mật khẩu hiện tại"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                  <Input
                    label="Mật khẩu mới"
                    type="password"
                    placeholder="Tối thiểu 10 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Input
                    label="Xác nhận mật khẩu mới"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />

                  <AnimatePresence>
                    {pwMsg ? (
                      <m.p
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={FAST_TRANSITION}
                        className={`text-xs font-medium ${
                          pwMsg.type === "ok" ? "text-status-save" : "text-accent-red"
                        }`}
                      >
                        {pwMsg.text}
                      </m.p>
                    ) : null}
                  </AnimatePresence>

                  <Button type="submit" size="sm" disabled={savingPw} className="w-full">
                    {savingPw ? "Đang cập nhật..." : "Đổi mật khẩu"}
                  </Button>
                </form>
              ) : (
                <div className="rounded border border-paper-rule bg-paper-canvas p-3 text-xs leading-relaxed text-ink-secondary">
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-accent-teal">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Tài khoản đăng nhập qua Google</span>
                  </div>
                  Tài khoản của bạn được xác thực trực tiếp bằng Google OAuth nên không sử dụng mật khẩu cục bộ trên Grada.
                </div>
              )}

              {tab === "security" ? (
                <div className="mt-4 border-t border-paper-rule pt-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-primary">Quyền riêng tư &amp; Pháp lý</span>
                    <div className="flex items-center gap-2">
                      <Link
                        href="/privacy"
                        target="_blank"
                        className="text-accent-teal hover:underline"
                      >
                        Bảo mật
                      </Link>
                      <span className="text-ink-muted">·</span>
                      <Link
                        href="/terms"
                        target="_blank"
                        className="text-accent-teal hover:underline"
                      >
                        Điều khoản
                      </Link>
                    </div>
                  </div>

                  {role !== "ADMIN" ? (
                    <div className="rounded border border-accent-red/30 bg-accent-red-tint/40 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-accent-red">
                          Xóa tài khoản &amp; dữ liệu cá nhân
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteBox((prev) => !prev);
                            setDeleteError(null);
                            setDeleteConfirmText("");
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent-red hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{showDeleteBox ? "Đóng" : "Xóa"}</span>
                        </button>
                      </div>

                      {showDeleteBox ? (
                        <form onSubmit={handleDeleteAccount} className="space-y-2.5">
                          <p className="text-[11px] leading-relaxed text-ink-secondary">
                            Hành động này sẽ xóa vĩnh viễn tài khoản và dữ liệu gắn liền (không thể
                            hoàn tác). Nhập{" "}
                            <code className="font-mono-num rounded bg-paper-sheet px-1 py-0.5 text-accent-red">
                              {DELETE_ACCOUNT_CONFIRM_TEXT}
                            </code>{" "}
                            để xác nhận:
                          </p>
                          <Input
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder={DELETE_ACCOUNT_CONFIRM_TEXT}
                            required
                          />
                          {deleteError ? (
                            <p className="text-xs font-medium text-accent-red">{deleteError}</p>
                          ) : null}
                          <Button
                            type="submit"
                            size="sm"
                            variant="danger"
                            disabled={deletingAccount}
                            className="w-full"
                          >
                            {deletingAccount ? "Đang xóa tài khoản..." : "Xác nhận xóa vĩnh viễn"}
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-paper-rule bg-paper-canvas px-4 py-2.5">
              <span className="text-[11px] text-ink-muted">Grada Account</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-accent-red-tint hover:text-accent-red cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
                  </m.div>
                </>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </div>
  );
}
