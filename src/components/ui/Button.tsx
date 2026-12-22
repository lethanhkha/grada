import * as React from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#0F3D3E] text-[#FFFDF9] border border-[#0F3D3E] hover:bg-[#0A2B2C] disabled:opacity-50",
  secondary:
    "bg-[#FFFDF9] text-[#1A1918] border border-[#E4DDD0] hover:border-[#CFC6B6] hover:bg-[#F2ECE1]/60 disabled:opacity-50",
  danger:
    "bg-[#B9382C] text-[#FFFDF9] border border-[#B9382C] hover:bg-[#992C22] disabled:opacity-50",
  ghost:
    "bg-transparent text-[#57534E] border border-transparent hover:bg-[#F2ECE1] hover:text-[#1A1918] disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-xs",
  md: "min-h-10 px-4 py-2 text-sm",
  lg: "min-h-11 px-5 py-2.5 text-sm",
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-150 enabled:active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] focus-visible:ring-offset-1 cursor-pointer disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
