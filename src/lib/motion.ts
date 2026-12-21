export const EASE_PAPER_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_PAPER_IN = [0.4, 0, 1, 1] as const;
export const EASE_INK = [0.2, 0, 0, 1] as const;

export const PAPER_TRANSITION = {
  duration: 0.22,
  ease: EASE_PAPER_OUT,
} as const;

export const SHEET_TRANSITION = {
  duration: 0.2,
  ease: EASE_PAPER_OUT,
} as const;

export const EXIT_TRANSITION = {
  duration: 0.14,
  ease: EASE_PAPER_IN,
} as const;

export const FAST_TRANSITION = {
  duration: 0.14,
  ease: EASE_INK,
} as const;

export const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 36,
  mass: 0.8,
} as const;
