"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { signOut } from "@/server/auth/client";

export function StudentHeader({ studentName }: { studentName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="border-b border-[#E4DDD0] bg-[#FFFDF9]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <GradaWordmark href="/student" />
          <nav className="flex items-center gap-5" aria-label="Điều hướng học sinh">
            <Link
              href="/student"
              className={`py-5 text-sm font-medium transition-colors duration-150 ${
                pathname === "/student"
                  ? "border-b-2 border-[#0F3D3E] text-[#0F3D3E]"
                  : "text-[#57534E] hover:text-[#1A1918]"
              }`}
            >
              Lớp học của tôi
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-sm font-medium text-[#1A1918] sm:inline">
            {studentName}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="inline-flex items-center gap-1.5 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-[border-color,color,transform] duration-150 active:scale-[0.98] hover:border-[#CFC6B6] hover:text-[#B9382C]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  );
}
