"use client";

import * as React from "react";
import { m } from "motion/react";
import { PAPER_TRANSITION } from "@/lib/motion";

export default function StudentTemplate({ children }: { children: React.ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={PAPER_TRANSITION}
    >
      {children}
    </m.div>
  );
}
