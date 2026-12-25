const SIZE_MAP = {
  sm: 20,
  md: 26,
  lg: 36,
} as const;

export function GradaLogoMark({
  size = "md",
  variant = "filled",
  className,
}: {
  size?: keyof typeof SIZE_MAP;
  variant?: "filled" | "outline";
  className?: string;
}) {
  const dim = SIZE_MAP[size];
  const isOutline = variant === "outline";
  const fg = isOutline ? "var(--accent-teal)" : "var(--on-accent)";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={dim}
      height={dim}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x={isOutline ? 1 : 0}
        y={isOutline ? 1 : 0}
        width={isOutline ? 30 : 32}
        height={isOutline ? 30 : 32}
        rx="4"
        fill={isOutline ? "var(--paper-sheet)" : "var(--accent-teal)"}
        stroke={isOutline ? "var(--accent-teal)" : "none"}
        strokeWidth={isOutline ? 1.75 : 0}
      />
      {/* Editorial geometric G monogram */}
      <path
        d="M21.6 11.2A8 8 0 1 0 23.7 17.5"
        stroke={fg}
        strokeWidth="3.1"
        strokeLinecap="butt"
      />
      <path
        d="M16 17.5H20.8"
        stroke={fg}
        strokeWidth="3.1"
        strokeLinecap="butt"
      />
      {/* Signature red-pen grading dot terminating the crossbar */}
      <rect
        x="21.9"
        y="15.95"
        width="3.2"
        height="3.2"
        rx="0.6"
        fill="var(--accent-red)"
      />
    </svg>
  );
}
