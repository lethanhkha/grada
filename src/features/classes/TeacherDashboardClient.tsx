"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, Check, Plus, RefreshCw, Users } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { FAST_TRANSITION } from "@/lib/motion";

type TeacherClassItem = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  status: string;
  requireApproval: boolean;
  _count: { members: number; assignments: number };
};

export function TeacherDashboardClient() {
  const [classes, setClasses] = React.useState<TeacherClassItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [requireApproval, setRequireApproval] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [rotatingId, setRotatingId] = React.useState<string | null>(null);
  const rotatingRef = React.useRef(false);
  const creatingRef = React.useRef(false);

  const fetchClasses = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/classes");
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được danh sách lớp học.");
        return;
      }
      setClasses(data.classes ?? []);
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRotateCode = async (id: string) => {
    if (rotatingRef.current) return;
    rotatingRef.current = true;
    setRotatingId(id);
    try {
      const res = await fetch(`/api/v1/classes/${id}/rotate-code`, { method: "POST" });
      if (res.ok) {
        await fetchClasses();
      }
    } finally {
      rotatingRef.current = false;
      setRotatingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingRef.current) return;
    creatingRef.current = true;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, requireApproval }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error?.message || "Không thể tạo lớp học.");
        return;
      }
      setCreateOpen(false);
      setName("");
      setDescription("");
      setRequireApproval(false);
      fetchClasses();
    } catch {
      setFormError("Lỗi kết nối máy chủ.");
    } finally {
      creatingRef.current = false;
      setSaving(false);
    }
  };

  const totalStudents = classes.reduce((acc, c) => acc + c._count.members, 0);
  const totalAssignments = classes.reduce((acc, c) => acc + c._count.assignments, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-paper-rule pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
            Tổng quan học vụ
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Quản lý lớp học, mã mời tham gia và theo dõi tiến độ nộp bài.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tạo lớp học
        </Button>
      </div>

      {/* Dải 4 chỉ số phân cách bằng đường kẻ dọc mảnh */}
      <div className="grid grid-cols-2 divide-y divide-paper-rule rounded border border-paper-rule bg-paper-sheet sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: "Lớp đang mở", value: classes.filter((c) => c.status === "ACTIVE").length },
          { label: "Tổng sinh viên", value: totalStudents },
          { label: "Bài đã giao", value: totalAssignments },
          { label: "Tổng số lớp", value: classes.length },
        ].map((kpi) => (
          <div key={kpi.label} className="editorial-accent-top p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
              {kpi.label}
            </p>
            <p className="font-mono-num mt-2 text-3xl font-semibold text-ink-primary">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-ink-primary">
          Danh sách lớp học
        </h2>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchClasses} />
        ) : classes.length === 0 ? (
          <EmptyState
            title="Bạn chưa có lớp học nào"
            description="Tạo lớp học đầu tiên để lấy mã mời và giao bài kiểm tra cho học sinh."
            illustrationSrc="/brand/empty-classes.webp"
            illustrationAlt="Sổ điểm danh và hồ sơ lớp học"
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Tạo lớp học đầu tiên
              </Button>
            }
          />
        ) : (
          <>
            {/* Card dọc trên Mobile */}
            <div className="space-y-3 md:hidden">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/teacher/classes/${cls.id}`}
                      className="min-w-0 flex-1 text-sm font-semibold text-ink-primary hover:text-accent-teal hover:underline break-words"
                    >
                      {cls.name}
                    </Link>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                        cls.status === "ACTIVE"
                          ? "bg-status-save-tint text-status-save"
                          : "bg-paper-stone text-ink-secondary"
                      }`}
                    >
                      {cls.status === "ACTIVE" ? "Đang mở" : "Lưu trữ"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span className="font-mono-num inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-accent-teal" strokeWidth={1.75} />
                      {cls._count.members} học sinh
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      <code className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-2 py-0.5 text-xs font-medium text-ink-primary">
                        {cls.joinCode}
                      </code>
                      <button
                        type="button"
                        title="Sao chép link mời"
                        onClick={() =>
                          handleCopy(`${window.location.origin}/join/${cls.joinCode}`, cls.id)
                        }
                        className="rounded p-1.5 text-ink-secondary hover:bg-paper-stone hover:text-accent-teal"
                      >
                        {copiedId === cls.id ? (
                          <Check className="h-3.5 w-3.5 text-status-save" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Đổi mã lớp mới"
                        disabled={rotatingId === cls.id}
                        onClick={() => handleRotateCode(cls.id)}
                        className="rounded p-1.5 text-ink-secondary hover:bg-paper-stone hover:text-accent-teal disabled:opacity-40 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-paper-rule pt-2.5">
                    <Link
                      href={`/teacher/classes/${cls.id}`}
                      className="inline-flex w-full items-center justify-center rounded border border-paper-rule bg-paper-canvas px-3 py-2 text-xs font-medium text-accent-teal"
                    >
                      Xem chi tiết lớp
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Bảng trên Tablet / Desktop */}
            <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Tên lớp</th>
                    <th className="px-4 py-3">Sĩ số</th>
                    <th className="px-4 py-3">Mã lớp</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-rule">
                  {classes.map((cls) => (
                    <tr key={cls.id} className="transition-colors duration-150 hover:bg-paper-canvas/80">
                      <td className="px-4 py-3.5 font-medium text-ink-primary">
                        <Link
                          href={`/teacher/classes/${cls.id}`}
                          className="transition-colors duration-150 hover:text-accent-teal hover:underline"
                        >
                          {cls.name}
                        </Link>
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-ink-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {cls._count.members}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="inline-flex items-center gap-1.5">
                          <code className="font-mono-num rounded border border-paper-rule bg-paper-canvas px-2 py-0.5 text-xs font-medium text-ink-primary">
                            {cls.joinCode}
                          </code>
                          <button
                            type="button"
                            title="Sao chép link mời"
                            onClick={() =>
                              handleCopy(`${window.location.origin}/join/${cls.joinCode}`, cls.id)
                            }
                            className="rounded p-1 text-ink-secondary transition-colors duration-150 hover:bg-paper-stone hover:text-accent-teal"
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              {copiedId === cls.id ? (
                                <m.span
                                  key="copied"
                                  initial={{ scale: 0.75, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.75, opacity: 0 }}
                                  transition={FAST_TRANSITION}
                                  className="inline-flex"
                                >
                                  <Check className="h-3.5 w-3.5 text-status-save" />
                                </m.span>
                              ) : (
                                <m.span
                                  key="copy"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  transition={FAST_TRANSITION}
                                  className="inline-flex"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </m.span>
                              )}
                            </AnimatePresence>
                          </button>
                          <button
                            type="button"
                            title="Đổi mã lớp mới"
                            disabled={rotatingId === cls.id}
                            onClick={() => handleRotateCode(cls.id)}
                            className="rounded p-1 text-ink-secondary hover:bg-paper-stone hover:text-accent-teal disabled:opacity-40 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                            cls.status === "ACTIVE"
                              ? "bg-status-save-tint text-status-save"
                              : "bg-paper-stone text-ink-secondary"
                          }`}
                        >
                          {cls.status === "ACTIVE" ? "Đang mở" : "Lưu trữ"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/teacher/classes/${cls.id}`}
                          className="text-xs font-medium text-accent-teal hover:underline"
                        >
                          Xem chi tiết
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo lớp học mới"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Tên lớp học"
            placeholder="Ví dụ: Vật lý đại cương 1 - K64"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Mô tả ngắn (tùy chọn)"
            placeholder="Học kỳ 1 năm học 2026–2027"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-ink-primary">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
              className="h-4 w-4 rounded border-paper-strong accent-accent-teal"
            />
            Duyệt học sinh trước khi vào lớp
          </label>
          {formError ? <p className="text-xs text-accent-red">{formError}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang tạo..." : "Tạo lớp"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
