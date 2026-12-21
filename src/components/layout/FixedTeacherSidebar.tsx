"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PenLine,
  X,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { UserProfilePopover } from "@/components/layout/UserProfilePopover";
import { EXIT_TRANSITION, SHEET_TRANSITION, TAB_SPRING } from "@/lib/motion";
import { signOut } from "@/server/auth/client";

const TEACHER_NAV = [
  { href: "/teacher", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/teacher/classes", label: "Lớp học", icon: BookOpen, exact: false },
  { href: "/teacher/questions", label: "Ngân hàng câu hỏi", icon: FolderKanban, exact: false },
  { href: "/teacher/exams", label: "Đề thi", icon: FileText, exact: false },
  { href: "/teacher/grading", label: "Chấm bài", icon: PenLine, exact: false, showBadge: true },
];

export function FixedTeacherSidebar({
  teacherName,
  teacherEmail = "",
  teacherRole = "TEACHER",
  emailVerified = false,
  pendingGradingCount = 0,
}: {
  teacherName: string;
  teacherEmail?: string;
  teacherRole?: "STUDENT" | "TEACHER" | "ADMIN";
  emailVerified?: boolean;
  pendingGradingCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const initials = teacherName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#F2ECE1] border-r border-[#E4DDD0]">
      <div className="shrink-0 border-b border-[#E4DDD0] px-5 py-5">
        <GradaWordmark href="/teacher" subtitle="Giảng viên" />
      </div>
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" aria-label="Điều hướng giảng viên">
          {TEACHER_NAV.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`relative flex items-center justify-between rounded px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? "text-[#0F3D3E]"
                    : "text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1A1918]"
                }`}
              >
                {isActive ? (
                  <m.span
                    layoutId="teacher-nav-active"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded border-l-2 border-[#0F3D3E] bg-[#FFFDF9]"
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </span>
                {item.showBadge && pendingGradingCount > 0 ? (
                  <span className="font-mono-num relative z-10 rounded bg-[#B9382C] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[#FFFDF9]">
                    {pendingGradingCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

      <div className="shrink-0 border-t border-[#E4DDD0] p-3 space-y-2">
        <Link
          href="/student"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-between rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#1A1918] transition-colors duration-150 hover:border-[#0F3D3E] hover:text-[#0F3D3E]"
        >
          <span>Màn hình Học sinh</span>
          <ArrowLeftRight className="h-3.5 w-3.5 text-[#0F3D3E]" strokeWidth={1.75} />
        </Link>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <UserProfilePopover
              name={teacherName}
              email={teacherEmail}
              role={teacherRole}
              emailVerified={emailVerified}
              placement="top-left"
              triggerClassName="flex w-full min-w-0 items-center gap-2.5 rounded p-1.5 text-left transition-colors duration-150 hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#CFC6B6] bg-[#FFFDF9] text-xs font-semibold text-[#0F3D3E]">
                {initials || "GV"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#1A1918]">{teacherName}</p>
                <p className="text-xs text-[#57534E]">Hồ sơ & tài khoản</p>
              </div>
            </UserProfilePopover>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="rounded p-1.5 text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#B9382C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#E4DDD0] bg-[#F2ECE1] px-4 py-3 lg:hidden">
        <GradaWordmark href="/teacher" subtitle="Giảng viên" />
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Mở menu"
          className="rounded border border-[#E4DDD0] bg-[#FFFDF9] p-2 text-[#1A1918]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <m.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%", transition: EXIT_TRANSITION }}
              transition={SHEET_TRANSITION}
              className="relative z-10 w-64"
            >
              {navContent}
            </m.div>
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex-1 bg-[#1A1918]/30"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        ) : null}
      </AnimatePresence>

      <aside className="hidden w-60 shrink-0 lg:sticky lg:top-0 lg:z-40 lg:block lg:h-screen">
        {navContent}
      </aside>
    </>
  );
}
