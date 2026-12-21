import crypto from "node:crypto";
import { ClassStatus, MemberStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function generateJoinCode(): string {
  const bytes = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `GRD-${bytes.slice(0, 6)}`;
}

export const classRepository = {
  async listByOwner(ownerId: string) {
    return prisma.class.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            members: { where: { status: MemberStatus.APPROVED } },
            assignments: true,
          },
        },
      },
    });
  },

  async findOwnedById(classId: string, ownerId: string) {
    return prisma.class.findFirst({
      where: { id: classId, ownerId },
      include: {
        members: {
          where: { status: { not: MemberStatus.REMOVED } },
          orderBy: { joinedAt: "desc" },
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
        assignments: {
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { attempts: true } },
          },
        },
      },
    });
  },

  async create(data: {
    ownerId: string;
    name: string;
    description?: string;
    requireApproval: boolean;
    joinCode: string;
  }) {
    return prisma.class.create({
      data,
    });
  },

  async updateOwned(
    classId: string,
    ownerId: string,
    data: {
      name?: string;
      description?: string | null;
      requireApproval?: boolean;
      status?: ClassStatus;
      joinCode?: string;
    }
  ) {
    const existing = await prisma.class.findFirst({
      where: { id: classId, ownerId },
      select: { id: true },
    });
    if (!existing) return null;

    return prisma.class.update({
      where: { id: classId },
      data,
    });
  },

  async deleteOwned(classId: string, ownerId: string) {
    const res = await prisma.class.deleteMany({
      where: { id: classId, ownerId },
    });
    return res.count > 0;
  },

  async findByJoinCode(joinCode: string) {
    return prisma.class.findUnique({
      where: { joinCode },
      select: {
        id: true,
        name: true,
        ownerId: true,
        status: true,
        joinCodeExpires: true,
        requireApproval: true,
      },
    });
  },

  async upsertMembership(classId: string, userId: string, status: MemberStatus) {
    return prisma.classMember.upsert({
      where: { classId_userId: { classId, userId } },
      update: { status, joinedAt: new Date() },
      create: { classId, userId, status },
    });
  },

  async updateMemberStatus(
    classId: string,
    memberId: string,
    ownerId: string,
    status: MemberStatus
  ) {
    const member = await prisma.classMember.findFirst({
      where: { id: memberId, classId, class: { ownerId } },
      select: { id: true },
    });
    if (!member) return null;

    return prisma.classMember.update({
      where: { id: memberId },
      data: { status },
    });
  },

  async listStudentClasses(studentId: string) {
    return prisma.classMember.findMany({
      where: {
        userId: studentId,
        status: MemberStatus.APPROVED,
        class: { status: ClassStatus.ACTIVE },
      },
      orderBy: { joinedAt: "desc" },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            description: true,
            joinCode: true,
            owner: { select: { name: true } },
          },
        },
      },
    });
  },
};
