"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, Play, Trash2, UserX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type ClassDetail = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  members: Array<{
    id: string;
    status: "PENDING" | "APPROVED" | "REMOVED";
    joinedAt: string;
    user: { id: string; name: string; email: string };
  }>;
  assignments: Array<{
    id: string;
    title: string;
    openAt: string;
    closeAt: string;
    durationMinutes: number;
    _count: { attempts: number };
  }>;
};

export default function TeacherClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [cls, setCls] = React.useState<ClassDetail | null>(null);
  const [previewingId, setPreviewingId] = React.useState<string | null>(null);
  const previewRef = React.useRef(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [unassignTarget, setUnassignTarget] = React.useState<
    ClassDetail["assignments"][number] | null
  >(null);
  const [unassigning, setUnassigning] = React.useState(false);
  const [unassignError, setUnassignError] = React.useState<string | null>(null);
  const [forceText, setForceText] = React.useState("");
  const unassignRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/classes/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Không tải được chi tiết lớp.");
        return;
      }
      setCls(data.class);
    } catch {
      setError("Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleMemberAction = async (memberId: string, status: "APPROVED" | "REMOVED") => {
    const res = await fetch(`/api/v1/classes/${id}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const handleStartPreview = async (assignmentId: string) => {
    if (previewRef.current) return;
    previewRef.current = true;
    setPreviewingId(assignmentId);
    let navigating = false;
    try {
      const res = await fetch(`/api/v1/assignments/${assignmentId}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.attempt?.id) {
        navigating = true;
        router.push(`/student/exam/${data.attempt.id}`);
      }
    } finally {
      if (!navigating) {
        previewRef.current = false;
        setPreviewingId(null);
      }
    }
  };

  const handleConfirmUnassign = async () => {
    if (!unassignTarget || unassignRef.current) return;
    const hasAttempts = (unassignTarget._count.attempts ?? 0) > 0;
    if (hasAttempts && forceText.trim().toUpperCase() !== "XOA") return;
    unassignRef.current = true;
    setUnassigning(true);
    setUnassignError(null);
    try {
      const res = await fetch(
        `/api/v1/assignments/${unassignTarget.id}${hasAttempts ? "?force=true" : ""}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUnassignError(data?.error?.message || "Không thể hủy giao bài.");
        return;
      }
      setUnassignTarget(null);
      setForceText("");
      await load();
    } catch {
      setUnassignError("Lỗi kết nối máy chủ.");
    } finally {
      unassignRef.current = false;
      setUnassigning(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !cls) return <ErrorState message={error || "Không tìm thấy lớp."} onRetry={load} />;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/teacher/classes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent-teal"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại danh sách lớp
        </Link>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4 border-b border-paper-rule pb-4">
          <div>
            <h1 className="font-editorial text-2xl font-semibold text-ink-primary">{cls.name}</h1>
            {cls.description ? (
              <p className="mt-1 text-sm text-ink-secondary">{cls.description}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-secondary">Mã lớp:</span>
            <code className="font-mono-num rounded border border-paper-rule bg-paper-sheet px-2.5 py-1 text-sm font-semibold text-accent-teal">
              {cls.joinCode}
            </code>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-ink-primary">
          Thành viên ({cls.members.length})
        </h2>
        {/* Card dọc trên Mobile */}
        <div className="space-y-2.5 md:hidden">
          {cls.members.length === 0 ? (
            <div className="rounded border border-paper-rule bg-paper-sheet p-6 text-center text-sm text-ink-secondary">
              Chưa có học sinh nào tham gia lớp.
            </div>
          ) : (
            cls.members.map((m) => (
              <div
                key={m.id}
                className="rounded border border-paper-rule bg-paper-sheet p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-primary">{m.user.name}</p>
                    <p className="truncate text-xs text-ink-secondary">{m.user.email}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                      m.status === "APPROVED"
                        ? "bg-status-save-tint text-status-save"
                        : "bg-status-warn-tint text-status-warn"
                    }`}
                  >
                    {m.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-paper-rule pt-2">
                  {m.status === "PENDING" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleMemberAction(m.id, "APPROVED")}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Duyệt
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleMemberAction(m.id, "REMOVED")}
                    className="text-accent-red"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Xóa
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Họ tên</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-rule">
              {cls.members.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-secondary">
                    Chưa có học sinh nào tham gia lớp.
                  </td>
                </tr>
              ) : (
                cls.members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-ink-primary">{m.user.name}</td>
                    <td className="px-4 py-3 text-ink-secondary">{m.user.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          m.status === "APPROVED"
                            ? "bg-status-save-tint text-status-save"
                            : "bg-status-warn-tint text-status-warn"
                        }`}
                      >
                        {m.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {m.status === "PENDING" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleMemberAction(m.id, "APPROVED")}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Duyệt
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleMemberAction(m.id, "REMOVED")}
                          className="text-accent-red"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          Xóa
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-xl font-semibold text-ink-primary">
            Bài thi đã giao ({cls.assignments.length})
          </h2>
          <Link href="/teacher/exams" className="text-sm font-medium text-accent-teal hover:underline">
            + Giao đề từ kho đề thi
          </Link>
        </div>

        {/* Card dọc trên Mobile */}
        <div className="space-y-3 md:hidden">
          {cls.assignments.length === 0 ? (
            <div className="rounded border border-paper-rule bg-paper-sheet p-6 text-center text-sm text-ink-secondary">
              Chưa có bài thi nào được giao cho lớp này.
            </div>
          ) : (
            cls.assignments.map((a) => (
              <div
                key={a.id}
                className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink-primary break-words">{a.title}</p>
                  <div className="font-mono-num flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                    <span>{a.durationMinutes} phút</span>
                    <span>{a._count.attempts} lượt làm</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-rule pt-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/teacher/assignments/${a.id}`}
                      className="inline-flex min-h-8 items-center rounded border border-paper-rule bg-paper-canvas px-3 py-1.5 text-xs font-medium text-accent-teal"
                    >
                      Mở sổ chấm & thống kê
                    </Link>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={previewingId === a.id}
                      onClick={() => void handleStartPreview(a.id)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {previewingId === a.id ? "Đang mở..." : "Thi thử"}
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Hủy giao bài cho lớp"
                    onClick={() => {
                      setUnassignTarget(a);
                      setUnassignError(null);
                      setForceText("");
                    }}
                    className="text-ink-secondary hover:bg-accent-red-tint hover:text-accent-red"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hủy giao
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Tên bài thi</th>
                <th className="px-4 py-3">Thời lượng</th>
                <th className="px-4 py-3">Lượt làm</th>
                <th className="px-4 py-3 text-right">Chấm & Thống kê</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-rule">
              {cls.assignments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-secondary">
                    Chưa có bài thi nào được giao cho lớp này.
                  </td>
                </tr>
              ) : (
                cls.assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium text-ink-primary">{a.title}</td>
                    <td className="font-mono-num px-4 py-3 text-ink-secondary">
                      {a.durationMinutes} phút
                    </td>
                    <td className="font-mono-num px-4 py-3 text-ink-secondary">
                      {a._count.attempts}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/teacher/assignments/${a.id}`}
                          className="text-xs font-medium text-accent-teal hover:underline"
                        >
                          Mở sổ chấm & thống kê
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={previewingId === a.id}
                          onClick={() => void handleStartPreview(a.id)}
                        >
                          <Play className="h-3.5 w-3.5" />
                          {previewingId === a.id ? "Đang mở..." : "Thi thử"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Hủy giao bài cho lớp"
                          onClick={() => {
                            setUnassignTarget(a);
                            setUnassignError(null);
                            setForceText("");
                          }}
                          className="text-ink-secondary hover:bg-accent-red-tint hover:text-accent-red"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hủy giao
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={Boolean(unassignTarget)}
        onClose={() => {
          if (unassigning) return;
          setUnassignTarget(null);
          setForceText("");
        }}
        title={
          (unassignTarget?._count.attempts ?? 0) > 0
            ? "Cảnh báo hủy giao bài đã có lượt làm"
            : "Xác nhận hủy giao bài"
        }
        footer={
          <>
            <Button
              variant="secondary"
              disabled={unassigning}
              onClick={() => {
                setUnassignTarget(null);
                setForceText("");
              }}
            >
              Đóng
            </Button>
            <Button
              variant="danger"
              disabled={
                unassigning ||
                ((unassignTarget?._count.attempts ?? 0) > 0 &&
                  forceText.trim().toUpperCase() !== "XOA")
              }
              onClick={() => void handleConfirmUnassign()}
            >
              {unassigning
                ? "Đang hủy..."
                : (unassignTarget?._count.attempts ?? 0) > 0
                  ? "Hủy giao & xóa lượt làm"
                  : "Xác nhận hủy giao"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-primary">
          <p>
            Bạn muốn hủy giao bài <strong>{unassignTarget?.title}</strong> khỏi lớp{" "}
            <strong>{cls.name}</strong>? Đề thi gốc trong Kho đề thi vẫn được giữ nguyên.
          </p>
          {(unassignTarget?._count.attempts ?? 0) > 0 ? (
            <div className="space-y-3 rounded border border-accent-red/40 bg-accent-red-tint p-3 text-xs text-accent-red">
              <p className="font-semibold">
                Đợt giao này đang có {unassignTarget?._count.attempts} lượt làm bài của học sinh.
              </p>
              <p>
                Nếu tiếp tục hủy giao, toàn bộ lượt làm bài và điểm số của đợt giao này sẽ bị xóa
                vĩnh viễn.
              </p>
              <div>
                <label className="mb-1 block font-semibold text-ink-primary">
                  Nhập <span className="font-mono-num text-accent-red">XOA</span> để xác nhận:
                </label>
                <Input
                  value={forceText}
                  onChange={(e) => setForceText(e.target.value)}
                  placeholder="Nhập XOA"
                  autoComplete="off"
                />
              </div>
            </div>
          ) : null}
          {unassignError ? (
            <div className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red">
              {unassignError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
