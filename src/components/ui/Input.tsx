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
            className="mb-1.5 block text-sm font-medium text-[#1A1918]"
          >
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={`h-10 w-full rounded border bg-[#FFFDF9] px-3 text-sm text-[#1A1918] placeholder:text-[#8C857B] transition-[border-color,box-shadow,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] focus-visible:ring-offset-1 ${
            error ? "border-[#B9382C]" : "border-[#E4DDD0] hover:border-[#CFC6B6]"
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="mt-1 text-xs text-[#B9382C]">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-xs text-[#57534E]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";
