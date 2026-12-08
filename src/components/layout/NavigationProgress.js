"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * NavigationProgress — a thin brand bar at the top of the screen while the next page loads.
 * Starts when an internal link is clicked; completes when the URL actually changes.
 * Must be rendered inside <Suspense> (it reads search params).
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}?${searchParams?.toString() || ""}`;

  // The URL we were on when a navigation started (null = idle).
  // Loading while the URL hasn't changed yet; "done" once it has.
  const [startedFrom, setStartedFrom] = useState(null);
  const state = startedFrom === null ? "idle" : startedFrom === currentUrl ? "loading" : "done";

  // Start on internal link clicks (same origin, same tab, different URL).
  useEffect(() => {
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setStartedFrom(`${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Fade the bar out after completing, and never leave it running if navigation is cancelled.
  useEffect(() => {
    if (state === "idle") return undefined;
    const timer = setTimeout(() => setStartedFrom(null), state === "done" ? 500 : 10000);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === "idle") return null;
  return <div className="nav-progress" data-state={state} role="progressbar" aria-label="Loading page" />;
}
