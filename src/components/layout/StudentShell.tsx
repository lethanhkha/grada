"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { StudentHeader } from "@/components/layout/StudentHeader";

export function StudentShell({
  studentName,
  studentEmail,
  studentRole,
  emailVerified,
  children,
}: {
  studentName: string;
  studentEmail?: string;
  studentRole?: "STUDENT" | "TEACHER" | "ADMIN";
  emailVerified?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isExamRoom = pathname.startsWith("/student/exam/");

  if (isExamRoom) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-paper-canvas">
      <StudentHeader
        studentName={studentName}
        studentEmail={studentEmail}
        studentRole={studentRole}
        emailVerified={emailVerified}
      />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
