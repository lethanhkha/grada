import { ClassStatus, MemberStatus, Role } from "@prisma/client";
import type { Principal } from "@/server/access/guards";
import { AppError } from "@/server/http/errors";
import { classRepository, generateJoinCode } from "@/server/repositories/classRepository";
import { checkRateLimit } from "@/server/rate-limit";
import { prisma } from "@/lib/prisma";

export const classService = {
  async listTeacherClasses(principal: Principal) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới có thể xem danh sách lớp giảng dạy.", 403);
    }
    return classRepository.listByOwner(principal.id);
  },

  async getTeacherClassDetail(principal: Principal, classId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền truy cập.", 403);
    }
    const cls = await classRepository.findOwnedById(classId, principal.id);
    if (!cls) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lớp học.", 404);
    }
    return cls;
  },

  async createClass(
    principal: Principal,
    input: { name: string; description?: string; requireApproval: boolean }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Chỉ giảng viên mới được tạo lớp học.", 403);
    }

    const total = await prisma.class.count({ where: { ownerId: principal.id } });
    if (total >= 50) {
      throw new AppError("CONFLICT", "Bạn đã đạt giới hạn số lớp học (50 lớp).", 409);
    }

    return classRepository.create({
      ownerId: principal.id,
      name: input.name,
      description: input.description,
      requireApproval: input.requireApproval,
      joinCode: generateJoinCode(),
    });
  },

  async updateClass(
    principal: Principal,
    classId: string,
    input: {
      name?: string;
      description?: string | null;
      requireApproval?: boolean;
      status?: ClassStatus;
    }
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền sửa lớp học.", 403);
    }
    const updated = await classRepository.updateOwned(classId, principal.id, input);
    if (!updated) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lớp học.", 404);
    }
    return updated;
  },

  async rotateJoinCode(principal: Principal, classId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền đổi mã lớp.", 403);
    }
    const updated = await classRepository.updateOwned(classId, principal.id, {
      joinCode: generateJoinCode(),
    });
    if (!updated) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lớp học.", 404);
    }
    return updated;
  },

  async deleteClass(principal: Principal, classId: string) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền xóa lớp.", 403);
    }
    const deleted = await classRepository.deleteOwned(classId, principal.id);
    if (!deleted) {
      throw new AppError("NOT_FOUND", "Không tìm thấy lớp học.", 404);
    }
    return { deleted: true };
  },

  async joinByCode(principal: Principal, code: string, ipAddress: string) {
    await checkRateLimit({
      key: `join-class:${principal.id}:${ipAddress}`,
      limit: 15,
      windowSeconds: 300,
      message: "Bạn thử mã lớp quá nhiều lần. Vui lòng chờ 5 phút.",
    });

    const cls = await classRepository.findByJoinCode(code);
    if (!cls || cls.status !== ClassStatus.ACTIVE) {
      throw new AppError("NOT_FOUND", "Mã lớp không tồn tại hoặc lớp đã đóng.", 404);
    }

    if (cls.joinCodeExpires && cls.joinCodeExpires < new Date()) {
      throw new AppError("FORBIDDEN", "Mã lớp đã hết hạn.", 403);
    }

    if (cls.ownerId === principal.id) {
      throw new AppError("CONFLICT", "Bạn là giảng viên phụ trách lớp này.", 409);
    }

    const status = cls.requireApproval ? MemberStatus.PENDING : MemberStatus.APPROVED;
    const member = await classRepository.upsertMembership(cls.id, principal.id, status);

    return {
      classId: cls.id,
      className: cls.name,
      status: member.status,
    };
  },

  async updateMember(
    principal: Principal,
    classId: string,
    memberId: string,
    status: MemberStatus
  ) {
    if (principal.role !== Role.TEACHER && principal.role !== Role.ADMIN) {
      throw new AppError("FORBIDDEN", "Không có quyền quản lý thành viên.", 403);
    }
    const updated = await classRepository.updateMemberStatus(classId, memberId, principal.id, status);
    if (!updated) {
      throw new AppError("NOT_FOUND", "Không tìm thấy thành viên trong lớp.", 404);
    }
    return updated;
  },

  async listStudentClasses(principal: Principal) {
    return classRepository.listStudentClasses(principal.id);
  },
};
