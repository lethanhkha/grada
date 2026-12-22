import * as React from "react";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-sm font-medium text-ink-primary"
          >
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={`h-10 w-full rounded border bg-paper-sheet px-3 text-sm text-ink-primary placeholder:text-ink-muted transition-[border-color,box-shadow,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal focus-visible:ring-offset-1 focus-visible:ring-offset-paper-canvas ${
            error ? "border-accent-red" : "border-paper-rule hover:border-paper-strong"
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="mt-1 text-xs text-accent-red">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-xs text-ink-secondary">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";
