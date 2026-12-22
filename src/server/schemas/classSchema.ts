import { z } from "zod";
import { extractClassJoinCode } from "@/lib/class-join-code";

export const createClassSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên lớp học phải có ít nhất 2 ký tự.")
    .max(120, "Tên lớp học tối đa 120 ký tự."),
  description: z.string().trim().max(500).optional(),
  requireApproval: z.boolean().optional().default(false),
});

export const updateClassSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  requireApproval: z.boolean().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export const joinClassSchema = z.object({
  code: z
    .string()
    .trim()
    .max(300, "Mã lớp hoặc đường dẫn quá dài.")
    .transform((v) => extractClassJoinCode(v))
    .refine((v) => v.length >= 4 && v.length <= 32, "Mã lớp không hợp lệ."),
});

export const updateMemberSchema = z.object({
  status: z.enum(["APPROVED", "REMOVED"]),
});
