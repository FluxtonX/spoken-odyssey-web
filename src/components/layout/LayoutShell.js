"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useAuth } from "@/context/AuthProvider";
import { isPublicRoute } from "@/lib/routes";
import DashboardBackground from "@/components/layout/DashboardBackground";
import PublishWizard from "@/components/modals/PublishWizard";
import MemoryViewModal from "@/components/modals/MemoryViewModal";
import LandingFooter from "@/components/landing/LandingFooter";
import DashboardHeader from "@/components/layout/DashboardHeader";
import { Toaster } from "@/components/ui/Toast";
import { ConfirmDialogHost } from "@/components/ui/ConfirmDialog";
import CommandPalette from "@/components/layout/CommandPalette";
import NavigationProgress from "@/components/layout/NavigationProgress";
import NavBar from "@/components/navigation/NavBar";
import useScrollRestoration from "@/hooks/useScrollRestoration";

// Signed-in routes that render their own full-screen chrome instead of the shared top bar.
const ROUTES_WITHOUT_TOP_BAR = ["/profile-setup"];

// Shared content width & gutters for every signed-in page (top bar, page body and footer align to it).
const CONTENT_FRAME = "mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10";

/** Sticky top bar: transparent at the top of the page, gains a hairline + soft shadow once you scroll. */
function StickyTopBar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300 ${
        scrolled
          ? "border-ink-900/[0.07] bg-white/80 shadow-[0_8px_24px_-18px_rgba(11,14,36,0.35)]"
          : "border-transparent bg-canvas/60"
      }`}
    >
      <div className={CONTENT_FRAME}>
        <DashboardHeader />
      </div>
    </div>
  );
}

/** Slim footer for the signed-in app (the public website keeps its full footer). */
function AppFooter() {
  return (
    <footer className="border-t border-ink-900/[0.06]">
      <div className={`${CONTENT_FRAME} flex flex-col items-center justify-between gap-2 py-5 text-[13px] text-ink-500 sm:flex-row`}>
        <p>&copy; {new Date().getFullYear()} Spoken Odyssey</p>
        <nav aria-label="Footer" className="flex items-center gap-5">
          <Link href="/settings?section=privacy" className="transition hover:text-ink-900">Privacy settings</Link>
          <Link href="/support" className="transition hover:text-ink-900">Help &amp; support</Link>
        </nav>
      </div>
    </footer>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[var(--background)]" role="status" aria-live="polite">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 animate-ping rounded-full bg-brand-500/15 [animation-duration:1.8s]" />
        <img src="/brand/odyssey-mark.png" alt="" className="relative h-16 w-16 object-contain" />
      </div>
      <div className="flex h-5 items-end gap-[3px]" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-full w-[3px] animate-eq rounded-full bg-ink-300" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
      <span className="sr-only">Loading Spoken Odyssey…</span>
    </div>
  );
}

export default function LayoutShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, loading } = useAuth();
  const guestAccessibleSupportRoute = pathname === "/support" || pathname?.startsWith("/support/");

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!isAuthenticated && !isPublicRoute(pathname) && !guestAccessibleSupportRoute) {
      router.replace("/auth");
    }
  }, [isAuthenticated, loading, pathname, router, guestAccessibleSupportRoute]);

  // Back/Forward returns to where you were — signed-in app only (public site untouched).
  const inSignedInApp = !loading && isAuthenticated && (!isPublicRoute(pathname) || guestAccessibleSupportRoute);
  useScrollRestoration(inSignedInApp ? pathname : null);

  if (loading) {
    return <LoadingScreen />;
  }

  const publicRoute = isPublicRoute(pathname);
  const shouldRedirect = !isAuthenticated && !publicRoute && !guestAccessibleSupportRoute;

  if (shouldRedirect) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated || (publicRoute && !guestAccessibleSupportRoute)) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-[var(--background)]">
        {children}
        <LandingFooter />
      </div>
    );
  }

  return (
    // reducedMotion="user": framer-motion animations respect the device's "reduce motion" setting.
    <MotionConfig reducedMotion="user">
    <div className="relative flex min-h-screen flex-col text-[var(--foreground)]">
      {/* overflow-x-clip (not overflow-hidden) so the sticky top bar keeps working */}
      <div className="relative flex flex-1 flex-col overflow-x-clip md:flex-row">
        <DashboardBackground />

        {/* Sidebar / bottom bar live outside the animated page wrapper: a transform on an
            ancestor would re-anchor these `position: fixed` bars and make them jump during transitions. */}
        <NavBar />

        <main className="relative z-10 flex min-h-screen w-full min-w-0 flex-1 flex-col pb-24 md:pb-0 md:pl-[88px] lg:pl-64">
          {!ROUTES_WITHOUT_TOP_BAR.some((route) => pathname?.startsWith(route)) && <StickyTopBar />}
          {/* key={pathname} replays the enter animation on each page change */}
          <div key={pathname} className={`${CONTENT_FRAME} animate-page-in flex-1 pb-12 pt-6 md:pb-16 md:pt-8`}>
            {children}
          </div>
          <AppFooter />
        </main>

        <PublishWizard />
        <MemoryViewModal />
        <CommandPalette />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <Toaster />
        <ConfirmDialogHost />
      </div>
    </div>
    </MotionConfig>
  );
}
