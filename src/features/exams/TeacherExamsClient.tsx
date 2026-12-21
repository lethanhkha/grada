"use client";

import * as React from "react";
import { CopyPlus, Lock, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/States";
import { QuestionBankClient, type QuestionItem } from "@/features/questions/QuestionBankClient";

type ExamSummary = {
  id: string;
  title: string;
  description: string | null;
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  isLocked: boolean;
  _count: { questions: number; revisions: number };
  revisions: Array<{
    id: string;
    revisionNumber: number;
    totalPoints: number;
    publishedAt: string;
  }>;
};

type ClassOption = { id: string; name: string };

export function TeacherExamsClient() {
  const [exams, setExams] = React.useState<ExamSummary[]>([]);
  const [classes, setClasses] = React.useState<ClassOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [builderOpen, setBuilderOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [shuffleChoices, setShuffleChoices] = React.useState(true);
  const [selectedItems, setSelectedItems] = React.useState<
    Array<{ question: QuestionItem; points: number }>
  >([]);
  const [savingExam, setSavingExam] = React.useState(false);
  const [builderError, setBuilderError] = React.useState<string | null>(null);

  const [assignModal, setAssignModal] = React.useState<{
    revisionId: string;
    examTitle: string;
  } | null>(null);
  const [assignClassId, setAssignClassId] = React.useState("");
  const [assignTitle, setAssignTitle] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(45);
  const [maxAttempts, setMaxAttempts] = React.useState(1);
  const [resultVisibility, setResultVisibility] = React.useState<
    "IMMEDIATE" | "AFTER_CLOSE" | "NEVER"
  >("IMMEDIATE");
  const [assigning, setAssigning] = React.useState(false);
  const [assignMsg, setAssignMsg] = React.useState<string | null>(null);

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
      setExams(examsData.exams ?? []);
      setClasses(clsData.classes ?? []);
      if (clsData.classes?.[0]?.id && !assignClassId) {
        setAssignClassId(clsData.classes[0].id);
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [assignClassId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const toggleSelectQuestion = (q: QuestionItem) => {
    setSelectedItems((prev) => {
      const exists = prev.some((i) => i.question.id === q.id);
      if (exists) return prev.filter((i) => i.question.id !== q.id);
      return [...prev, { question: q, points: 1 }];
    });
  };

  const totalPoints = selectedItems.reduce((acc, i) => acc + (Number(i.points) || 0), 0);

  const handleSaveAndPublish = async (publishNow: boolean) => {
    setBuilderError(null);
    if (!title.trim() || selectedItems.length === 0) {
      setBuilderError("Vui lòng nhập tên đề thi và chọn ít nhất 1 câu hỏi.");
      return;
    }
    setSavingExam(true);
    try {
      const createRes = await fetch("/api/v1/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          shuffleQuestions,
          shuffleChoices,
          items: selectedItems.map((i) => ({
            questionId: i.question.id,
            points: Number(i.points) || 1,
          })),
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        setBuilderError(createData?.error?.message || "Không thể tạo đề thi.");
        return;
      }

      if (publishNow) {
        const pubRes = await fetch(`/api/v1/exams/${createData.exam.id}/publish`, {
          method: "POST",
        });
        if (!pubRes.ok) {
          const pubData = await pubRes.json();
          setBuilderError(pubData?.error?.message || "Không thể xuất bản đề.");
          return;
        }
      }

      setBuilderOpen(false);
      setTitle("");
      setSelectedItems([]);
      load();
    } catch {
      setBuilderError("Lỗi kết nối máy chủ.");
    } finally {
      setSavingExam(false);
    }
  };

  const handlePublishExisting = async (examId: string) => {
    const res = await fetch(`/api/v1/exams/${examId}/publish`, { method: "POST" });
    if (res.ok) load();
  };

  const handleDuplicate = async (examId: string) => {
    const res = await fetch(`/api/v1/exams/${examId}/duplicate`, { method: "POST" });
    if (res.ok) load();
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal) return;
    setAssigning(true);
    setAssignMsg(null);
    try {
      const now = new Date();
      const close = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const res = await fetch("/api/v1/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: assignClassId,
          revisionId: assignModal.revisionId,
          title: assignTitle || assignModal.examTitle,
          openAt: now.toISOString(),
          closeAt: close.toISOString(),
          durationMinutes: Number(durationMinutes) || 45,
          maxAttempts: Number(maxAttempts) || 1,
          allowLate: false,
          resultVisibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAssignMsg(data?.error?.message || "Không thể giao bài.");
        return;
      }
      setAssignModal(null);
      load();
    } catch {
      setAssignMsg("Lỗi kết nối máy chủ.");
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E4DDD0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#1A1918]">
            Đề thi & Giao bài
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Đề đã xuất bản tạo phiên bản bất biến để bảo toàn điểm số các lượt thi.
          </p>
        </div>
        <Button onClick={() => setBuilderOpen(!builderOpen)}>
          <Plus className="h-4 w-4" />
          {builderOpen ? "Đóng trình soạn đề" : "Soạn đề thi mới"}
        </Button>
      </div>

      {builderOpen ? (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <QuestionBankClient
              selectable
              selectedIds={selectedItems.map((i) => i.question.id)}
              onToggleSelect={toggleSelectQuestion}
            />
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-6 rounded border border-[#E4DDD0] bg-[#FFFDF9] p-5 space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#1A1918]">
                Tờ đề thi đang soạn
              </h2>
              <Input
                label="Tên đề thi"
                placeholder="Ví dụ: Đề kiểm tra giữa kỳ — Vật lý đại cương 1"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div className="space-y-2 border-y border-[#E4DDD0] py-3 text-sm">
                <label className="flex items-center justify-between">
                  <span className="text-[#1A1918]">Trộn thứ tự câu hỏi</span>
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="h-4 w-4 accent-[#0F3D3E]"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-[#1A1918]">Trộn thứ tự đáp án</span>
                  <input
                    type="checkbox"
                    checked={shuffleChoices}
                    onChange={(e) => setShuffleChoices(e.target.checked)}
                    className="h-4 w-4 accent-[#0F3D3E]"
                  />
                </label>
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto">
                {selectedItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#8C857B]">
                    Chọn câu hỏi ở cột bên trái để đưa vào đề.
                  </p>
                ) : (
                  selectedItems.map((item, idx) => (
                    <div
                      key={item.question.id}
                      className="flex items-center justify-between gap-2 rounded border border-[#E4DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
                    >
                      <span className="font-mono-num font-semibold text-[#0F3D3E]">
                        Câu {idx + 1}
                      </span>
                      <span className="truncate flex-1 text-[#1A1918]">{item.question.topic}</span>
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        value={item.points}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0.25;
                          setSelectedItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, points: val } : p))
                          );
                        }}
                        className="font-mono-num h-7 w-16 rounded border border-[#E4DDD0] bg-[#FFFDF9] px-2 text-right"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSelectQuestion(item.question)}
                        className="text-[#57534E] hover:text-[#B9382C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[#E4DDD0] pt-3">
                <span className="text-sm text-[#57534E]">Tổng điểm:</span>
                <span className="font-mono-num text-lg font-semibold text-[#0F3D3E]">
                  {totalPoints.toFixed(2)}
                </span>
              </div>

              {builderError ? <p className="text-xs text-[#B9382C]">{builderError}</p> : null}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  disabled={savingExam}
                  onClick={() => handleSaveAndPublish(false)}
                >
                  Lưu nháp
                </Button>
                <Button disabled={savingExam} onClick={() => handleSaveAndPublish(true)}>
                  <Sparkles className="h-4 w-4" />
                  Xuất bản đề
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-[#1A1918]">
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
          <div className="overflow-x-auto rounded border border-[#E4DDD0] bg-[#FFFDF9]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E4DDD0] bg-[#F2ECE1] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                <tr>
                  <th className="px-4 py-3">Tên đề thi</th>
                  <th className="px-4 py-3">Số câu</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DDD0]">
                {exams.map((exam) => {
                  const latestRev = exam.revisions[0];
                  return (
                    <tr key={exam.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3.5 font-medium text-[#1A1918]">
                        <div className="flex items-center gap-2">
                          {exam.isLocked ? (
                            <Lock className="h-3.5 w-3.5 text-[#57534E]" />
                          ) : null}
                          <span>{exam.title}</span>
                        </div>
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-[#57534E]">
                        {exam._count.questions} câu
                      </td>
                      <td className="px-4 py-3.5">
                        {latestRev ? (
                          <span className="rounded bg-[#E8F3EC] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">
                            Đã xuất bản v{latestRev.revisionNumber} ({latestRev.totalPoints}đ)
                          </span>
                        ) : (
                          <span className="rounded bg-[#F2ECE1] px-2 py-0.5 text-xs font-medium text-[#57534E]">
                            Bản nháp
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {!latestRev ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handlePublishExisting(exam.id)}
                            >
                              Xuất bản
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => {
                                setAssignModal({
                                  revisionId: latestRev.id,
                                  examTitle: exam.title,
                                });
                                setAssignTitle(exam.title);
                                setAssignMsg(null);
                              }}
                            >
                              <Send className="h-3.5 w-3.5" />
                              Giao bài
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Tạo bản sao để chỉnh sửa"
                            onClick={() => handleDuplicate(exam.id)}
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title="Giao bài kiểm tra cho lớp"
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1A1918]">Chọn lớp học</label>
            <select
              value={assignClassId}
              onChange={(e) => setAssignClassId(e.target.value)}
              required
              className="h-10 w-full rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 text-sm"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Tên bài giao"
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
              min={1}
              max={20}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1A1918]">
              Chính sách xem đáp án
            </label>
            <select
              value={resultVisibility}
              onChange={(e) =>
                setResultVisibility(e.target.value as "IMMEDIATE" | "AFTER_CLOSE" | "NEVER")
              }
              className="h-10 w-full rounded border border-[#E4DDD0] bg-[#FFFDF9] px-3 text-sm"
            >
              <option value="IMMEDIATE">Xem ngay sau khi nộp</option>
              <option value="AFTER_CLOSE">Xem sau khi đóng bài</option>
              <option value="NEVER">Không hiển thị đáp án đúng</option>
            </select>
          </div>
          {assignMsg ? <p className="text-xs text-[#B9382C]">{assignMsg}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAssignModal(null)}>
              Hủy
            </Button>
            <Button type="submit" disabled={assigning || classes.length === 0}>
              {assigning ? "Đang giao..." : "Xác nhận giao bài"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
