"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronDown, LogOut } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { UserProfilePopover } from "@/components/layout/UserProfilePopover";
import { signOut } from "@/server/auth/client";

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
  const router = useRouter();

  const initials = studentName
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

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4DDD0] bg-[#FFFDF9]/95 backdrop-blur-[2px]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-8">
          <GradaWordmark href="/student" />
          <nav className="flex items-center gap-3 sm:gap-5" aria-label="Điều hướng học sinh">
            <Link
              href="/student"
              className={`whitespace-nowrap py-4 text-xs font-medium transition-colors duration-150 sm:py-5 sm:text-sm ${
                pathname === "/student"
                  ? "border-b-2 border-[#0F3D3E] text-[#0F3D3E]"
                  : "text-[#57534E] hover:text-[#1A1918]"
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
              className="inline-flex items-center gap-1.5 rounded border border-[#0F3D3E]/30 bg-[#E6F0EF] px-2.5 py-1.5 text-xs font-medium text-[#0F3D3E] transition-colors duration-150 hover:bg-[#0F3D3E] hover:text-[#FFFDF9]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Về màn Giảng viên</span>
            </Link>
          ) : null}

          <UserProfilePopover
            name={studentName}
            email={studentEmail}
            role={studentRole}
            emailVerified={emailVerified}
            placement="bottom-right"
            triggerClassName="inline-flex items-center gap-2 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#1A1918] transition-colors duration-150 hover:border-[#CFC6B6] hover:bg-[#F2ECE1]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] cursor-pointer"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0F3D3E] text-[10px] font-semibold text-[#FFFDF9]">
              {initials || "HS"}
            </span>
            <span className="hidden max-w-[140px] truncate sm:inline">{studentName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#57534E]" />
          </UserProfilePopover>

          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="inline-flex items-center gap-1.5 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-[border-color,color,transform] duration-150 active:scale-[0.98] hover:border-[#CFC6B6] hover:text-[#B9382C] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  );
}
