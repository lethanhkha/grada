"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UserProfilePopover } from "@/components/layout/UserProfilePopover";

export function StudentHeader({
  studentName,
  studentEmail = "",
  studentRole = "STUDENT",
  emailVerified = false,
}: {
  studentName: string;
  studentEmail?: string;
  studentRole?: "STUDENT" | "TEACHER" | "ADMIN";
  emailVerified?: boolean;
}) {
  const pathname = usePathname();

  const initials = studentName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <header className="sticky top-0 z-40 border-b border-paper-rule bg-paper-sheet/95 backdrop-blur-[2px]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-8">
          <GradaWordmark href="/student" />
          <nav className="flex items-center gap-3 sm:gap-5" aria-label="Điều hướng học sinh">
            <Link
              href="/student"
              className={`whitespace-nowrap py-4 text-xs font-medium transition-colors duration-150 sm:py-5 sm:text-sm ${
                pathname === "/student"
                  ? "border-b-2 border-accent-teal text-accent-teal"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Lớp học của tôi
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {studentRole === "TEACHER" || studentRole === "ADMIN" ? (
            <Link
              href="/teacher"
              className="inline-flex items-center gap-1.5 rounded border border-accent-teal/30 bg-accent-teal-tint px-2.5 py-1.5 text-xs font-medium text-accent-teal transition-colors duration-150 hover:bg-accent-teal hover:text-on-accent"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Về màn Giảng viên</span>
            </Link>
          ) : null}

          <ThemeToggle variant="icon" />

          <UserProfilePopover
            name={studentName}
            email={studentEmail}
            role={studentRole}
            emailVerified={emailVerified}
            placement="bottom-right"
            triggerClassName="inline-flex items-center gap-2 rounded border border-paper-rule bg-paper-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary transition-colors duration-150 hover:border-paper-strong hover:bg-paper-stone/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal cursor-pointer"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-teal text-[10px] font-semibold text-on-accent">
              {initials || "HS"}
            </span>
            <span className="hidden max-w-[140px] truncate sm:inline">{studentName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
          </UserProfilePopover>
        </div>
      </div>
    </header>
  );
}
