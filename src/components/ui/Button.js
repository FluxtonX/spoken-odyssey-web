"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import clsx from "clsx";

/**
 * Button — the single button primitive for the signed-in app.
 *
 * variant: "primary" | "gradient" | "secondary" | "ink" | "ghost" | "danger"
 * size:    "sm" (h-9) | "md" (h-11) | "lg" (h-12)
 * Pass `href` to render a Next.js Link with the same styling.
 */
const VARIANTS = {
  primary:
    "bg-brand-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_-10px_rgba(74,58,255,0.6)] hover:bg-brand-600",
  gradient: "btn-gradient",
  secondary:
    "border border-ink-900/[0.12] bg-white text-ink-800 shadow-[var(--shadow-xs)] hover:border-ink-900/20 hover:bg-ink-50",
  ink: "bg-ink-900 text-white hover:bg-ink-800",
  ghost: "text-ink-600 hover:bg-ink-900/[0.05] hover:text-ink-900",
  danger: "bg-red-500 text-white hover:bg-red-600 shadow-[0_8px_20px_-10px_rgba(239,68,68,0.6)]",
};

const SIZES = {
  sm: "h-9 gap-1.5 px-3.5 text-[13px]",
  md: "h-11 gap-2 px-5 text-[14px]",
  lg: "h-12 gap-2 px-6 text-[15px]",
};

const ICON_ONLY = { sm: "h-9 w-9", md: "h-11 w-11", lg: "h-12 w-12" };

const Button = forwardRef(function Button(
  {
    variant = "primary",
    size = "md",
    href,
    icon: Icon,
    iconRight: IconRight,
    iconOnly = false,
    loading = false,
    disabled = false,
    fullWidth = false,
    className,
    children,
    type = "button",
    ...props
  },
  ref
) {
  const iconSize = size === "sm" ? 15 : 17;
  const classes = clsx(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-full font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 disabled:pointer-events-none disabled:opacity-55",
    VARIANTS[variant],
    iconOnly ? ICON_ONLY[size] : SIZES[size],
    fullWidth && "w-full",
    className
  );

  const content = (
    <>
      {loading ? (
        <Loader2 size={iconSize} className="animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon size={iconSize} strokeWidth={2} aria-hidden="true" />
      )}
      {!iconOnly && children}
      {!iconOnly && IconRight && !loading && <IconRight size={iconSize} strokeWidth={2} aria-hidden="true" />}
    </>
  );

  if (href && !disabled) {
    return (
      <Link ref={ref} href={href} className={classes} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={classes} aria-busy={loading || undefined} {...props}>
      {content}
    </button>
  );
});

export default Button;
