"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  CopyPlus,
  FileText,
  FileUp,
  Link2,
  Lock,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";

type AssignmentLinkSummary = {
  id: string;
  title: string;
  shareCode: string | null;
  allowGuest: boolean;
  maxAttempts: number;
  durationMinutes: number;
  classId: string | null;
};

type ExamSummary = {
  id: string;
  title: string;
  description: string | null;
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  isLocked: boolean;
  assignmentCount?: number;
  attemptCount?: number;
  _count: { questions: number; revisions: number };
  revisions: Array<{
    id: string;
    revisionNumber: number;
    totalPoints: number;
    publishedAt: string;
    assignments?: AssignmentLinkSummary[];
  }>;
};

type ClassOption = { id: string; name: string };

function TeacherExamsInner() {
  const searchParams = useSearchParams();
  const shareExamIdParam = searchParams.get("share");

  const [exams, setExams] = React.useState<ExamSummary[]>([]);
  const [classes, setClasses] = React.useState<ClassOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionMsg, setActionMsg] = React.useState<string | null>(null);
  const [forceConfirmText, setForceConfirmText] = React.useState("");

  // Modal Giao bài / Tạo link thi
  const [assignModal, setAssignModal] = React.useState<{
    mode: "class" | "link";
    revisionId: string;
    examTitle: string;
    existingLinks: AssignmentLinkSummary[];
  } | null>(null);
  const [assignClassId, setAssignClassId] = React.useState("");
  const [assignTitle, setAssignTitle] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(45);
  const [maxAttempts, setMaxAttempts] = React.useState(1);
  const [allowGuest, setAllowGuest] = React.useState(false);
  const [resultVisibility, setResultVisibility] = React.useState<
    "IMMEDIATE" | "AFTER_CLOSE" | "NEVER"
  >("IMMEDIATE");
  const [assigning, setAssigning] = React.useState(false);
  const [assignMsg, setAssignMsg] = React.useState<string | null>(null);
  const [createdShareCode, setCreatedShareCode] = React.useState<string | null>(null);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  // Modal Xác nhận xóa
  const [deleteTarget, setDeleteTarget] = React.useState<ExamSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [busyExamId, setBusyExamId] = React.useState<string | null>(null);

  const autoOpenedShareRef = React.useRef(false);
  const busyRef = React.useRef(false);
  const deletingRef = React.useRef(false);
  const assigningRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examsRes, clsRes] = await Promise.all([
        fetch("/api/v1/exams"),
        fetch("/api/v1/classes"),
      ]);
      const examsData = await examsRes.json();
      const clsData = await clsRes.json();
      if (!examsRes.ok) {
        setError(examsData?.error?.message || "Không tải được danh sách đề thi.");
        return;
      }
      const loadedExams: ExamSummary[] = examsData.exams ?? [];
      setExams(loadedExams);
      setClasses(clsData.classes ?? []);
      if (clsData.classes?.[0]?.id && !assignClassId) {
        setAssignClassId(clsData.classes[0].id);
      }

      if (shareExamIdParam && !autoOpenedShareRef.current) {
        const target = loadedExams.find((ex) => ex.id === shareExamIdParam);
        const rev = target?.revisions[0];
        if (target && rev) {
          autoOpenedShareRef.current = true;
          setAssignModal({
            mode: "link",
            revisionId: rev.id,
            examTitle: target.title,
            existingLinks: rev.assignments ?? [],
          });
          setAssignTitle(target.title);
          setDurationMinutes(45);
          setMaxAttempts(0);
          setAllowGuest(true);
          setCreatedShareCode(rev.assignments?.[0]?.shareCode ?? null);
          setAssignMsg(null);
        }
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [assignClassId, shareExamIdParam]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handlePublishExisting = async (examId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyExamId(examId);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/v1/exams/${examId}/publish`, { method: "POST" });
      if (res.ok) {
        await load();
      } else {
        const data = await res.json().catch(() => ({}));
        setActionMsg(data?.error?.message || "Không thể xuất bản đề thi.");
      }
    } catch {
      setActionMsg("Lỗi kết nối máy chủ.");
    } finally {
      busyRef.current = false;
      setBusyExamId(null);
    }
  };

  const handleDuplicate = async (examId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyExamId(examId);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/v1/exams/${examId}/duplicate`, { method: "POST" });
      if (res.ok) {
        await load();
      } else {
        const data = await res.json().catch(() => ({}));
        setActionMsg(data?.error?.message || "Không thể tạo bản sao đề thi.");
      }
    } catch {
      setActionMsg("Lỗi kết nối máy chủ.");
    } finally {
      busyRef.current = false;
      setBusyExamId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    const hasHistory = (deleteTarget.assignmentCount ?? 0) > 0;
    if (hasHistory && forceConfirmText.trim().toUpperCase() !== "XOA") {
      return;
    }
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(
        `/api/v1/exams/${deleteTarget.id}${hasHistory ? "?force=true" : ""}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data?.error?.message || "Không thể xóa đề thi.");
        return;
      }
      setDeleteTarget(null);
      setForceConfirmText("");
      await load();
    } catch {
      setDeleteError("Lỗi kết nối máy chủ.");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const openShareOrAssignModal = (exam: ExamSummary, mode: "class" | "link") => {
    const rev = exam.revisions[0];
    if (!rev) return;
    const links = rev.assignments ?? [];
    setAssignModal({
      mode,
      revisionId: rev.id,
      examTitle: exam.title,
      existingLinks: links,
    });
    setAssignTitle(exam.title);
    setDurationMinutes(45);
    setMaxAttempts(mode === "link" ? 0 : 1);
    setAllowGuest(mode === "link");
    setCreatedShareCode(mode === "link" ? links.find((l) => l.shareCode)?.shareCode ?? null : null);
    setAssignMsg(null);
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || assigningRef.current) return;
    assigningRef.current = true;
    setAssigning(true);
    setAssignMsg(null);
    try {
      const now = new Date();
      const close = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const res = await fetch("/api/v1/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: assignModal.mode === "class" ? assignClassId : null,
          revisionId: assignModal.revisionId,
          title: assignTitle || assignModal.examTitle,
          openAt: now.toISOString(),
          closeAt: close.toISOString(),
          durationMinutes: Number(durationMinutes) || 45,
          maxAttempts: Math.max(0, Number(maxAttempts) || 0),
          allowLate: false,
          allowGuest,
          resultVisibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAssignMsg(data?.error?.message || "Không thể tạo link / giao bài.");
        return;
      }
      const code = data?.assignment?.shareCode as string | undefined;
      if (code) {
        setCreatedShareCode(code);
      } else {
        setAssignModal(null);
      }
      await load();
    } catch {
      setAssignMsg("Lỗi kết nối máy chủ.");
    } finally {
      assigningRef.current = false;
      setAssigning(false);
    }
  };

  const copyShareUrl = async (code: string) => {
    const url = `${window.location.origin}/exam/${code}`;
    await navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-paper-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
            Đề thi & Giao bài
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Đề đã xuất bản tạo phiên bản bất biến để bảo toàn điểm số các lượt thi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/teacher/exams/new?mode=docx"
            className="inline-flex h-10 items-center justify-center gap-2 rounded border border-paper-strong bg-paper-sheet px-3.5 text-sm font-medium text-ink-primary hover:bg-paper-stone"
          >
            <FileUp className="h-4 w-4" />
            Tải file .docx
          </Link>
          <Link
            href="/teacher/exams/new?mode=text"
            className="inline-flex h-10 items-center justify-center gap-2 rounded border border-paper-strong bg-paper-sheet px-3.5 text-sm font-medium text-ink-primary hover:bg-paper-stone"
          >
            <FileText className="h-4 w-4" />
            Tự soạn
          </Link>
          <Link
            href="/teacher/exams/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded bg-accent-teal px-4 text-sm font-medium text-on-accent hover:bg-accent-teal-hover"
          >
            <Plus className="h-4 w-4" />
            Soạn đề thi mới
          </Link>
        </div>
      </div>

      {actionMsg ? (
        <div
          role="alert"
          className="rounded border border-accent-red/40 bg-accent-red-tint px-4 py-2.5 text-xs text-accent-red"
        >
          {actionMsg}
        </div>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-ink-primary">
          Kho đề thi của bạn
        </h2>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : exams.length === 0 ? (
          <EmptyState
            title="Chưa có đề thi nào"
            description="Bấm 'Soạn đề thi mới' để ghép các câu hỏi từ ngân hàng và xuất bản đề."
          />
        ) : (
          <>
            {/* Card list trên Mobile */}
            <div className="space-y-3 md:hidden">
              {exams.map((exam) => {
                const latestRev = exam.revisions[0];
                const firstShareCode = latestRev?.assignments?.find((a) => a.shareCode)?.shareCode;
                return (
                  <div
                    key={exam.id}
                    className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 font-medium text-ink-primary">
                          {exam.isLocked ? (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                          ) : null}
                          <span className="break-words text-sm">{exam.title}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-num text-ink-secondary">
                            {exam._count.questions} câu
                          </span>
                          {latestRev ? (
                            <span className="rounded bg-status-save-tint px-2 py-0.5 text-[11px] font-medium text-status-save">
                              Đã xuất bản v{latestRev.revisionNumber} ({latestRev.totalPoints}đ)
                            </span>
                          ) : (
                            <span className="rounded bg-paper-stone px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                              Bản nháp
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-paper-rule pt-3">
                      {!latestRev ? (
                        <>
                          <Link
                            href={`/teacher/exams/new?edit=${exam.id}`}
                            className="inline-flex h-9 items-center gap-1 rounded border border-paper-rule bg-paper-canvas px-3 text-xs font-medium text-ink-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </Link>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busyExamId === exam.id}
                            onClick={() => handlePublishExisting(exam.id)}
                          >
                            {busyExamId === exam.id ? "Đang xử lý..." : "Xuất bản"}
                          </Button>
                        </>
                      ) : (
                        <>
                          {firstShareCode ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => copyShareUrl(firstShareCode)}
                            >
                              {copiedCode === firstShareCode ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-status-save" />
                                  Đã chép
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Chép link
                                </>
                              )}
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openShareOrAssignModal(exam, "link")}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            Link thi
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => openShareOrAssignModal(exam, "class")}
                          >
                            <Send className="h-3.5 w-3.5" />
                            Giao lớp
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Tạo bản sao để chỉnh sửa"
                        disabled={busyExamId === exam.id}
                        onClick={() => handleDuplicate(exam.id)}
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Xóa đề thi"
                        onClick={() => {
                          setDeleteTarget(exam);
                          setDeleteError(null);
                          setForceConfirmText("");
                        }}
                        className="hover:bg-accent-red-tint hover:text-accent-red"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bảng trên Tablet / Desktop */}
            <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Tên đề thi</th>
                    <th className="px-4 py-3">Số câu</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-rule">
                  {exams.map((exam) => {
                    const latestRev = exam.revisions[0];
                    const firstShareCode = latestRev?.assignments?.find((a) => a.shareCode)?.shareCode;
                    return (
                      <tr key={exam.id} className="hover:bg-paper-canvas/60">
                        <td className="px-4 py-3.5 font-medium text-ink-primary">
                          <div className="flex items-center gap-2">
                            {exam.isLocked ? (
                              <Lock className="h-3.5 w-3.5 text-ink-secondary" />
                            ) : null}
                            <span>{exam.title}</span>
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-3.5 text-ink-secondary">
                          {exam._count.questions} câu
                        </td>
                        <td className="px-4 py-3.5">
                          {latestRev ? (
                            <span className="rounded bg-status-save-tint px-2 py-0.5 text-xs font-medium text-status-save">
                              Đã xuất bản v{latestRev.revisionNumber} ({latestRev.totalPoints}đ)
                            </span>
                          ) : (
                            <span className="rounded bg-paper-stone px-2 py-0.5 text-xs font-medium text-ink-secondary">
                              Bản nháp
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {!latestRev ? (
                              <>
                                <Link
                                  href={`/teacher/exams/new?edit=${exam.id}`}
                                  title="Chỉnh sửa bản nháp"
                                  className="inline-flex h-8 items-center gap-1 rounded border border-paper-rule bg-paper-sheet px-2.5 text-xs font-medium text-ink-primary hover:border-paper-strong hover:bg-paper-stone/60"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Sửa
                                </Link>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={busyExamId === exam.id}
                                  onClick={() => handlePublishExisting(exam.id)}
                                >
                                  {busyExamId === exam.id ? "Đang xử lý..." : "Xuất bản"}
                                </Button>
                              </>
                            ) : (
                              <>
                                {firstShareCode ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    title="Sao chép nhanh link làm bài"
                                    onClick={() => copyShareUrl(firstShareCode)}
                                  >
                                    {copiedCode === firstShareCode ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-status-save" />
                                        Đã chép
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        Chép link
                                      </>
                                    )}
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openShareOrAssignModal(exam, "link")}
                                >
                                  <Link2 className="h-3.5 w-3.5" />
                                  Link thi
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => openShareOrAssignModal(exam, "class")}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  Giao lớp
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Tạo bản sao để chỉnh sửa"
                              disabled={busyExamId === exam.id}
                              onClick={() => handleDuplicate(exam.id)}
                            >
                              <CopyPlus className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Xóa đề thi"
                              onClick={() => {
                                setDeleteTarget(exam);
                                setDeleteError(null);
                                setForceConfirmText("");
                              }}
                              className="hover:bg-accent-red-tint hover:text-accent-red"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Modal Giao bài / Tạo link thi */}
      <Modal
        open={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title={
          assignModal?.mode === "link"
            ? "Tạo & Chia sẻ link làm bài"
            : "Giao bài kiểm tra cho lớp"
        }
      >
        <div className="space-y-4">
          {createdShareCode ? (
            <div className="rounded border border-accent-teal/30 bg-accent-teal-tint p-3.5 space-y-2">
              <p className="text-xs font-semibold text-accent-teal">
                Link làm bài đã sẵn sàng để gửi cho học sinh:
              </p>
              <div className="flex items-center gap-2">
                <code className="font-mono-num flex-1 truncate rounded border border-paper-rule bg-paper-sheet px-2.5 py-1.5 text-xs text-ink-primary">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/exam/${createdShareCode}`
                    : `/exam/${createdShareCode}`}
                </code>
                <Button size="sm" type="button" onClick={() => copyShareUrl(createdShareCode)}>
                  {copiedCode === createdShareCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Sao chép
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleAssign} className="space-y-4">
            {assignModal?.mode === "class" ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-primary">Chọn lớp học</label>
                <select
                  value={assignClassId}
                  onChange={(e) => setAssignClassId(e.target.value)}
                  required
                  className="h-10 w-full rounded border border-paper-rule bg-paper-sheet px-3 text-sm"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <Input
              label="Tên bài thi hiển thị"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Thời lượng (phút)"
                type="number"
                min={1}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                required
              />
              <Input
                label="Số lượt làm tối đa"
                type="number"
                min={0}
                max={99}
                hint="0 = Không giới hạn lượt làm"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-primary">
                Chính sách xem đáp án
              </label>
              <select
                value={resultVisibility}
                onChange={(e) =>
                  setResultVisibility(e.target.value as "IMMEDIATE" | "AFTER_CLOSE" | "NEVER")
                }
                className="h-10 w-full rounded border border-paper-rule bg-paper-sheet px-3 text-sm"
              >
                <option value="IMMEDIATE">Xem ngay sau khi nộp</option>
                <option value="AFTER_CLOSE">Xem sau khi đóng bài</option>
                <option value="NEVER">Không hiển thị đáp án đúng</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 rounded border border-paper-rule bg-paper-canvas p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={allowGuest}
                onChange={(e) => setAllowGuest(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-accent-teal"
              />
              <div>
                <span className="font-semibold text-ink-primary">
                  Cho phép làm bài không cần tài khoản (chỉ nhập tên)
                </span>
                <p className="mt-0.5 text-ink-secondary">
                  Khuyến nghị bật cho link luyện tập/pretest công khai; tắt nếu cần xác minh đúng danh sách lớp.
                </p>
              </div>
            </label>

            {assignMsg ? <p className="text-xs text-accent-red">{assignMsg}</p> : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAssignModal(null)}>
                Đóng
              </Button>
              <Button
                type="submit"
                disabled={assigning || (assignModal?.mode === "class" && classes.length === 0)}
              >
                {assigning
                  ? "Đang tạo..."
                  : assignModal?.mode === "link"
                    ? "Tạo link mới"
                    : "Xác nhận giao bài"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Modal Xác nhận xóa đề thi */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setForceConfirmText("");
        }}
        title={
          (deleteTarget?.assignmentCount ?? 0) > 0
            ? "Cảnh báo xóa vĩnh viễn đề thi"
            : "Xác nhận xóa đề thi"
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteTarget(null);
                setForceConfirmText("");
              }}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={
                deleting ||
                ((deleteTarget?.assignmentCount ?? 0) > 0 &&
                  forceConfirmText.trim().toUpperCase() !== "XOA")
              }
              onClick={handleConfirmDelete}
            >
              {deleting
                ? "Đang xóa..."
                : (deleteTarget?.assignmentCount ?? 0) > 0
                  ? "Xóa vĩnh viễn"
                  : "Xóa đề thi"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-primary">
          <p>
            Bạn có chắc chắn muốn xóa đề thi <strong>{deleteTarget?.title}</strong>? Thao tác này
            không thể hoàn tác.
          </p>
          {(deleteTarget?.assignmentCount ?? 0) > 0 ? (
            <div className="space-y-3 rounded border border-accent-red/40 bg-accent-red-tint p-3 text-xs text-accent-red">
              <p className="font-semibold">
                Đề thi này đang có {deleteTarget?.assignmentCount} bài giao / link thi và{" "}
                {deleteTarget?.attemptCount ?? 0} lượt làm bài liên quan.
              </p>
              <p>
                Nếu tiếp tục, toàn bộ bài giao, link thi, lượt làm bài và điểm số của học sinh thuộc
                đề này sẽ bị xóa vĩnh viễn khỏi hệ thống.
              </p>
              <div>
                <label className="mb-1 block font-semibold text-ink-primary">
                  Nhập <span className="font-mono-num text-accent-red">XOA</span> để xác nhận xóa
                  vĩnh viễn:
                </label>
                <Input
                  value={forceConfirmText}
                  onChange={(e) => setForceConfirmText(e.target.value)}
                  placeholder="Nhập XOA"
                  autoComplete="off"
                />
              </div>
            </div>
          ) : null}
          {deleteError ? (
            <div className="rounded border border-accent-red/40 bg-accent-red-tint px-3 py-2 text-xs text-accent-red">
              {deleteError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

export function TeacherExamsClient() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded border border-paper-rule bg-paper-sheet p-8 text-center text-sm text-ink-secondary">
          Đang tải kho đề thi...
        </div>
      }
    >
      <TeacherExamsInner />
    </React.Suspense>
  );
}
