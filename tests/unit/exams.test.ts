import { describe, expect, it, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { examService } from "@/server/services/examService";
import { assignmentService } from "@/server/services/assignmentService";
import { prisma } from "@/lib/prisma";

describe("Slice 3 & 4 — Đề thi bất biến & Giao bài", () => {
  const teacherA = {
    id: "teacher-a",
    email: "ta@grada.vn",
    name: "TS. Đặng Quốc Tuấn",
    role: Role.TEACHER,
    emailVerified: true,
  };
  const studentA = {
    id: "student-a",
    email: "sa@grada.vn",
    name: "Võ Thanh Hằng",
    role: Role.STUDENT,
    emailVerified: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("TC-19: khóa sửa trực tiếp khi đề đã xuất bản (isLocked)", async () => {
    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb) => {
      const fakeTx = {
        exam: {
          findFirst: vi.fn().mockResolvedValue({ id: "ex-1", isLocked: true }),
        },
      };
      return cb(fakeTx as never);
    });

    await expect(
      examService.updateExam(teacherA, "ex-1", {
        title: "Sửa đề",
        shuffleQuestions: false,
        shuffleChoices: false,
        items: [{ questionId: "q-1", points: 1 }],
      })
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
  });

  it("TC-22: chặn giao bài khi lớp hoặc revision không thuộc giảng viên", async () => {
    vi.spyOn(prisma.class, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.examRevision, "findFirst").mockResolvedValue({ id: "rev-1" } as never);

    await expect(
      assignmentService.createAssignment(teacherA, {
        classId: "cls-other",
        revisionId: "rev-1",
        title: "Kiểm tra",
        openAt: new Date().toISOString(),
        closeAt: new Date(Date.now() + 3600_000).toISOString(),
        durationMinutes: 45,
        maxAttempts: 1,
        allowLate: false,
        resultVisibility: "IMMEDIATE",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("TC-20: học sinh không được phép tạo đề thi", async () => {
    await expect(
      examService.createExam(studentA, {
        title: "Đề lậu",
        shuffleQuestions: false,
        shuffleChoices: false,
        items: [{ questionId: "q-1", points: 1 }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });
});
