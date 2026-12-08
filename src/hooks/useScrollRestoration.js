"use client";

import { useEffect } from "react";

const STORAGE_KEY = "so_scroll_positions";
const MAX_WAIT_MS = 2500;

function readPositions() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function savePosition(key, y) {
  try {
    const positions = readPositions();
    positions[key] = y;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {}
}

/**
 * Restores the scroll position when the user goes Back/Forward to a page.
 *
 * Pages in this app load their data after mounting, so the browser's own restoration
 * runs before the content exists and lands at the top. We remember each URL's position
 * and, after a back/forward navigation, wait (briefly) until the page is tall enough
 * to scroll there. Any user scroll/touch/key during that wait cancels the restore.
 */
export default function useScrollRestoration(routeKey) {
  // Remember the position of the page we're on (throttled to animation frames).
  useEffect(() => {
    if (!routeKey) return undefined;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => savePosition(routeKey, window.scrollY));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [routeKey]);

  // Flag back/forward navigations so the next route change restores instead of starting at the top.
  useEffect(() => {
    const onPopState = () => {
      window.__soRestoreScroll = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // On route change after back/forward: wait for content, then restore.
  useEffect(() => {
    if (!routeKey || !window.__soRestoreScroll) return undefined;
    window.__soRestoreScroll = false;

    const target = readPositions()[routeKey];
    if (!target) return undefined;

    let cancelled = false;
    let frame = 0;
    const started = performance.now();
    const cancel = () => {
      cancelled = true;
    };
    const userEvents = ["wheel", "touchstart", "keydown", "mousedown"];
    userEvents.forEach((type) => window.addEventListener(type, cancel, { passive: true, once: true }));

    const tryRestore = () => {
      if (cancelled) return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll >= target - 4 || performance.now() - started > MAX_WAIT_MS) {
        window.scrollTo({ top: Math.min(target, Math.max(0, maxScroll)), behavior: "instant" });
        return;
      }
      frame = requestAnimationFrame(tryRestore);
    };
    frame = requestAnimationFrame(tryRestore);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      userEvents.forEach((type) => window.removeEventListener(type, cancel));
    };
  }, [routeKey]);
}
