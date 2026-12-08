import clsx from "clsx";

/**
 * EmptyState — shown when a list or section has nothing to display yet.
 * Pass `action` as a <Button /> (or any node).
 */
export default function EmptyState({ icon: Icon, title, description, action, compact = false, className }) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center rounded-[20px] border border-dashed border-ink-900/[0.12] bg-white/60 text-center",
        compact ? "px-6 py-10" : "px-6 py-16 sm:py-20",
        className
      )}
    >
      {Icon && (
        <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
          <Icon size={24} strokeWidth={1.7} aria-hidden="true" />
        </span>
      )}
      <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-ink-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
