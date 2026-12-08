"use client";

import clsx from "clsx";

/**
 * Tabs — segmented, horizontally scrollable tab bar.
 *
 * items:    [{ id, label, icon?, badge? }]
 * value:    active tab id
 * onChange: (id) => void
 * variant:  "pill" (segmented control, default) | "underline" (for in-card sub-navigation)
 */
export default function Tabs({ items, value, onChange, variant = "pill", className, ariaLabel = "Sections" }) {
  if (variant === "underline") {
    return (
      <div role="tablist" aria-label={ariaLabel} className={clsx("hide-scrollbar flex gap-6 overflow-x-auto border-b border-ink-900/[0.08]", className)}>
        {items.map((item) => {
          const active = item.id === value;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange?.(item.id)}
              className={clsx(
                "relative -mb-px flex shrink-0 items-center gap-2 border-b-2 pb-3 pt-1 text-[14px] font-medium transition-colors",
                active ? "border-brand-500 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900"
              )}
            >
              {Icon && <Icon size={16} aria-hidden="true" />}
              {item.label}
              {item.badge > 0 && <Badge active={active}>{item.badge}</Badge>}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={clsx("hide-scrollbar max-w-full overflow-x-auto", className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex items-center gap-1 rounded-full border border-ink-900/[0.07] bg-white p-1 shadow-[var(--shadow-xs)]"
      >
        {items.map((item) => {
          const active = item.id === value;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange?.(item.id)}
              className={clsx(
                "flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium transition-all",
                active ? "bg-ink-900 text-white shadow-sm" : "text-ink-500 hover:bg-ink-900/[0.04] hover:text-ink-900"
              )}
            >
              {Icon && <Icon size={15} aria-hidden="true" />}
              {item.label}
              {item.badge > 0 && <Badge active={active}>{item.badge}</Badge>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Badge({ active, children }) {
  return (
    <span
      className={clsx(
        "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
        active ? "bg-white/20 text-white" : "bg-brand-500 text-white"
      )}
    >
      {children}
    </span>
  );
}
