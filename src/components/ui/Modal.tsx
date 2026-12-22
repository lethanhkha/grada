"use client";

import * as React from "react";
import { X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { EXIT_TRANSITION, PAPER_TRANSITION } from "@/lib/motion";

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <m.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <m.div
            key="modal-sheet"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99, transition: EXIT_TRANSITION }}
            transition={PAPER_TRANSITION}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-md border border-paper-rule bg-paper-sheet shadow-[0_4px_12px_rgba(15,23,42,0.08)] sm:rounded"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-paper-rule px-4 py-3 sm:px-5 sm:py-3.5">
              <h2 id="modal-title" className="font-editorial text-lg font-semibold text-ink-primary">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng hộp thoại"
                className="flex h-10 w-10 items-center justify-center rounded text-ink-secondary transition-colors duration-150 hover:bg-paper-stone hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
            {footer ? (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-paper-rule bg-paper-canvas px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-3">
                {footer}
              </div>
            ) : null}
          </m.div>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
