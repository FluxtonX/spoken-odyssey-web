import clsx from "clsx";

/** Skeleton — shimmering placeholder block while content loads. */
export default function Skeleton({ className }) {
  return <div aria-hidden="true" className={clsx("skeleton rounded-xl", className)} />;
}

/** PageSkeleton — generic loading layout: header, tab bar and a card grid. */
export function PageSkeleton({ cards = 6, label = "Loading" }) {
  return (
    <div role="status" aria-live="polite" className="animate-fade-in">
      <span className="sr-only">{label}…</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-9 w-72 max-w-full" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <Skeleton className="mt-8 h-11 w-80 max-w-full rounded-full" />
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white p-2">
            <Skeleton className="aspect-[4/3] w-full rounded-[14px]" />
            <div className="p-3">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** CardGridSkeleton — just the card grid, for loading states inside an already-rendered page. */
export function CardGridSkeleton({ cards = 6, className }) {
  return (
    <div role="status" aria-live="polite" className={clsx("col-span-full grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3", className)}>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white p-2">
          <Skeleton className="aspect-[4/3] w-full rounded-[14px]" />
          <div className="p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** ListSkeleton — placeholder rows for lists (notifications, members, sessions…). */
export function ListSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl border border-ink-900/[0.06] bg-white p-4">
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-2 h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
