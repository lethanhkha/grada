import { describe, expect, it, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { requireRole } from "@/server/access/guards";
import { gradingService } from "@/server/services/gradingService";
import { prisma } from "@/lib/prisma";

const mockHeaders = vi.hoisted(() => vi.fn().mockResolvedValue(new Headers()));
const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("@/server/auth/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

describe("Pha 6 — Ma trận phân quyền & Bảo mật hồi quy", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("TC-39: chặn TEACHER và STUDENT truy cập endpoint chỉ dành cho ADMIN", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-teacher" } });
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "u-teacher",
      email: "gv@grada.vn",
      name: "TS. Đặng Quốc Tuấn",
      role: Role.TEACHER,
      emailVerified: true,
      isLocked: false,
    } as never);

    await expect(requireRole([Role.ADMIN])).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("TC-39: tài khoản bị khóa (isLocked=true) bị từ chối ngay cả khi còn session", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-locked" } });
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "u-locked",
      email: "locked@grada.vn",
      name: "Tài khoản khóa",
      role: Role.STUDENT,
      emailVerified: true,
      isLocked: true,
    } as never);

    await expect(requireRole([Role.STUDENT])).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      status: 401,
    });
  });

  it("TC-38: giảng viên B không thể xem thống kê hoặc xuất CSV bài giao của giảng viên A", async () => {
    const teacherB = {
      id: "tea-b",
      email: "tb@grada.vn",
      name: "GV B",
      role: Role.TEACHER,
      emailVerified: true,
    };
    vi.spyOn(prisma.assignment, "findFirst").mockResolvedValue(null);

    await expect(
      gradingService.getStatistics(teacherB, "assign-of-teacher-a")
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      gradingService.exportCsv(teacherB, "assign-of-teacher-a")
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
