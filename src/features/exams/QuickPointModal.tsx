"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  distributePointsByType,
  type DraftQuestion,
  type DraftQuestionType,
} from "@/lib/exam-parser";

const TYPE_META: Array<{ type: DraftQuestionType; label: string }> = [
  { type: "SINGLE_CHOICE", label: "Tổng điểm câu trắc nghiệm 1 đáp án" },
  { type: "MULTIPLE_CHOICE", label: "Tổng điểm câu trắc nghiệm nhiều đáp án" },
  { type: "TRUE_FALSE", label: "Tổng điểm câu Đúng / Sai" },
  { type: "ESSAY", label: "Tổng điểm câu tự luận" },
];

export function QuickPointModal({
  open,
  onClose,
  questions,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  questions: DraftQuestion[];
  onApply: (nextQuestions: DraftQuestion[]) => void;
}) {
  const [targets, setTargets] = React.useState<Record<DraftQuestionType, string>>({
    SINGLE_CHOICE: "0",
    MULTIPLE_CHOICE: "0",
    TRUE_FALSE: "0",
    ESSAY: "0",
  });

  const typeCounts = React.useMemo(() => {
    const counts: Record<DraftQuestionType, number> = {
      SINGLE_CHOICE: 0,
      MULTIPLE_CHOICE: 0,
      TRUE_FALSE: 0,
      ESSAY: 0,
    };
    for (const q of questions) {
      counts[q.type] += 1;
    }
    return counts;
  }, [questions]);

  React.useEffect(() => {
    if (!open) return;
    const sums: Record<DraftQuestionType, number> = {
      SINGLE_CHOICE: 0,
      MULTIPLE_CHOICE: 0,
      TRUE_FALSE: 0,
      ESSAY: 0,
    };
    for (const q of questions) {
      sums[q.type] = Math.round((sums[q.type] + (Number(q.points) || 0)) * 100) / 100;
    }
    setTargets({
      SINGLE_CHOICE: String(sums.SINGLE_CHOICE),
      MULTIPLE_CHOICE: String(sums.MULTIPLE_CHOICE),
      TRUE_FALSE: String(sums.TRUE_FALSE),
      ESSAY: String(sums.ESSAY),
    });
  }, [open, questions]);

  const applyPresetTotal = (totalTarget: number) => {
    const totalCount = questions.length;
    if (totalCount === 0) return;

    const activeTypes = TYPE_META.filter((m) => typeCounts[m.type] > 0).map((m) => m.type);
    const next: Record<DraftQuestionType, string> = {
      SINGLE_CHOICE: "0",
      MULTIPLE_CHOICE: "0",
      TRUE_FALSE: "0",
      ESSAY: "0",
    };

    let running = 0;
    activeTypes.forEach((t, idx) => {
      if (idx === activeTypes.length - 1) {
        const rem = Math.round((totalTarget - running) * 100) / 100;
        next[t] = String(rem > 0 ? rem : 0);
      } else {
        const share = Math.round(((totalTarget * typeCounts[t]) / totalCount) * 100) / 100;
        running = Math.round((running + share) * 100) / 100;
        next[t] = String(share);
      }
    });
    setTargets(next);
  };

  const totalPreview = TYPE_META.reduce((acc, m) => {
    if (typeCounts[m.type] === 0) return acc;
    const val = Number.parseFloat(targets[m.type]);
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);

  const handleConfirm = () => {
    const numericTargets: Partial<Record<DraftQuestionType, number>> = {};
    for (const m of TYPE_META) {
      if (typeCounts[m.type] === 0) continue;
      const val = Number.parseFloat(targets[m.type]);
      if (Number.isFinite(val) && val > 0) {
        numericTargets[m.type] = val;
      }
    }
    const updated = distributePointsByType(questions, numericTargets);
    onApply(updated);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chia điểm nhanh"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={questions.length === 0}>
            Chia
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-primary">
            Tổng điểm:{" "}
            <strong className="font-mono-num text-base font-semibold text-accent-teal">
              {totalPreview.toFixed(2)}
            </strong>
          </p>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={() => applyPresetTotal(10)}>
              Chia đều 10đ
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => applyPresetTotal(100)}>
              Chia đều 100đ
            </Button>
          </div>
        </div>

        {questions.length === 0 ? (
          <p className="text-xs text-ink-secondary">Chưa có câu hỏi nào để chia điểm.</p>
        ) : (
          <div className="space-y-2.5">
            {TYPE_META.filter((m) => typeCounts[m.type] > 0).map((m) => {
              const count = typeCounts[m.type];
              const groupTotal = Number.parseFloat(targets[m.type]) || 0;
              const perQ = count > 0 ? Math.round((groupTotal / count) * 100) / 100 : 0;
              return (
                <div
                  key={m.type}
                  className="flex items-center justify-between gap-3 rounded border border-paper-rule bg-paper-canvas px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-primary">
                      {m.label}{" "}
                      <span className="font-mono-num text-xs text-ink-secondary">({count} Câu)</span>
                    </p>
                    <p className="font-mono-num text-[11px] text-ink-secondary">
                      ≈ {perQ} điểm / câu
                    </p>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={targets[m.type]}
                    onChange={(e) =>
                      setTargets((prev) => ({ ...prev, [m.type]: e.target.value }))
                    }
                    aria-label={m.label}
                    className="font-mono-num h-9 w-24 shrink-0 rounded border border-paper-strong bg-paper-sheet px-2.5 text-center text-sm font-semibold text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
