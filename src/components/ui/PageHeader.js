"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import clsx from "clsx";

/**
 * PageHeader — the standard title block for every signed-in page.
 *
 * eyebrow:     small uppercase label above the title (optional)
 * title:       page title (required)
 * accent:      optional serif-italic continuation of the title
 * description: one-line supporting text
 * actions:     buttons rendered on the right (stack below on mobile)
 * backHref:    shows a back link above the title
 * children:    extra content under the header (e.g. Tabs)
 */
export default function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  actions,
  backHref,
  backLabel = "Back",
  className,
  children,
}) {
  return (
    <header className={clsx("mb-8", className)}>
      {backHref && (
        <Link
          href={backHref}
          className="mb-4 inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[13px] font-medium text-ink-500 transition hover:text-ink-900"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {backLabel}
        </Link>
      )}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
          <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink-900 sm:text-[36px]">
            {title}
            {accent && <span className="font-display italic text-ink-500"> {accent}</span>}
          </h1>
          {description && (
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-500">{description}</p>
          )}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">{actions}</div>}
      </div>

      {children && <div className="mt-6">{children}</div>}
    </header>
  );
}

/** SectionTitle — consistent heading for a block inside a page. */
export function SectionTitle({ title, description, actions, className }) {
  return (
    <div className={clsx("mb-4 flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink-900">{title}</h2>
        {description && <p className="mt-0.5 text-[13.5px] text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
