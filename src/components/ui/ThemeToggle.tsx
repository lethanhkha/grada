"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { type ThemeMode, useTheme } from "@/components/ui/ThemeProvider";

const OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Thiết bị", icon: Monitor },
];

const NEXT_MODE: Record<ThemeMode, ThemeMode> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const MODE_LABEL: Record<ThemeMode, string> = {
  light: "Giao diện: Sáng (bấm để đổi sang Tối)",
  dark: "Giao diện: Tối (bấm để đổi theo Thiết bị)",
  system: "Giao diện: Theo thiết bị (bấm để đổi sang Sáng)",
};

export function ThemeToggle({
  variant = "icon",
  className = "",
}: {
  variant?: "icon" | "segmented";
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Chọn giao diện"
        className={`grid grid-cols-3 gap-1 rounded border border-paper-rule bg-paper-canvas p-0.5 ${className}`}
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mounted && theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTheme(opt.value)}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal ${
                active
                  ? "bg-paper-sheet text-accent-teal shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" strokeWidth={1.75} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const current: ThemeMode = mounted ? theme : "system";
  const Icon = current === "light" ? Sun : current === "dark" ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT_MODE[current])}
      title={MODE_LABEL[current]}
      aria-label={MODE_LABEL[current]}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-paper-rule bg-paper-canvas text-ink-secondary transition-[border-color,color,background-color] duration-150 hover:border-paper-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal cursor-pointer ${className}`}
    >
      <Icon className="h-4 w-4" strokeWidth={1.75} />
    </button>
  );
}
