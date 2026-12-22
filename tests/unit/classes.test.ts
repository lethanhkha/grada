import { describe, expect, it, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { extractClassJoinCode } from "@/lib/class-join-code";
import { joinClassSchema } from "@/server/schemas/classSchema";
import { classService } from "@/server/services/classService";
import { classRepository } from "@/server/repositories/classRepository";
import { clearMemoryRateLimits } from "@/server/rate-limit";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    class: {
      count: vi.fn().mockResolvedValue(0),
    },
  },
}));

describe("Slice 1 — Quản lý lớp học & phân quyền IDOR", () => {
  const teacherA = {
    id: "teacher-a",
    email: "t1@grada.vn",
    name: "TS. Đặng Quốc Tuấn",
    role: Role.TEACHER,
    emailVerified: true,
  };
  const studentA = {
    id: "student-a",
    email: "s1@grada.vn",
    name: "Võ Thanh Hằng",
    role: Role.STUDENT,
    emailVerified: true,
  };

  beforeEach(() => {
    clearMemoryRateLimits();
    vi.restoreAllMocks();
  });

  it("TC-11: chặn học sinh tạo lớp hoặc xem chi tiết lớp giảng viên", async () => {
    await expect(
      classService.createClass(studentA, { name: "Lớp giả", requireApproval: false })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      classService.getTeacherClassDetail(studentA, "cls-1")
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("TC-11: giảng viên B không thể xem/sửa lớp của giảng viên A (IDOR)", async () => {
    vi.spyOn(classRepository, "findOwnedById").mockResolvedValue(null);
    await expect(
      classService.getTeacherClassDetail(teacherA, "cls-of-other-teacher")
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("TC-09: chặn brute-force mã lớp sau 15 lần thử", async () => {
    vi.spyOn(classRepository, "findByJoinCode").mockResolvedValue(null);
    for (let i = 0; i < 15; i++) {
      await expect(
        classService.joinByCode(studentA, "GRD-0000", "127.0.0.1")
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    await expect(
      classService.joinByCode(studentA, "GRD-0000", "127.0.0.1")
    ).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
  });

  it("tự động tách mã lớp từ link mời đầy đủ hoặc đường dẫn /join/...", () => {
    expect(extractClassJoinCode("https://grada.lethanhkha.id.vn/join/GRD-05F87E")).toBe(
      "GRD-05F87E"
    );
    expect(extractClassJoinCode("http://localhost:3000/join/grd-05f87e/?ref=1")).toBe(
      "GRD-05F87E"
    );
    expect(extractClassJoinCode("  /join/GRD-99AA11  ")).toBe("GRD-99AA11");
    expect(extractClassJoinCode("grd-1234")).toBe("GRD-1234");

    expect(
      joinClassSchema.parse({ code: "https://grada.lethanhkha.id.vn/join/GRD-05F87E" }).code
    ).toBe("GRD-05F87E");
  });
});
