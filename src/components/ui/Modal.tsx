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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <m.div
            key="modal-sheet"
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.99, transition: EXIT_TRANSITION }}
            transition={PAPER_TRANSITION}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded border border-[#E4DDD0] bg-[#FFFDF9] shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
          >
            <div className="flex items-center justify-between border-b border-[#E4DDD0] px-5 py-3.5">
              <h2 id="modal-title" className="font-editorial text-lg font-semibold text-[#1A1918]">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng hộp thoại"
                className="rounded p-1 text-[#57534E] transition-colors duration-150 hover:bg-[#F2ECE1] hover:text-[#1A1918] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-5">{children}</div>
            {footer ? (
              <div className="flex items-center justify-end gap-2 border-t border-[#E4DDD0] bg-[#FAF7F2] px-5 py-3">
                {footer}
              </div>
            ) : null}
          </m.div>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
