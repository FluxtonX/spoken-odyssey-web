"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthProvider";
import { isPublicRoute } from "@/lib/routes";
import DashboardBackground from "@/components/layout/DashboardBackground";
import PublishWizard from "@/components/modals/PublishWizard";
import MemoryViewModal from "@/components/modals/MemoryViewModal";
import LandingFooter from "@/components/landing/LandingFooter";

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
    <div className="relative flex min-h-screen flex-col text-[var(--foreground)]">
      <div className="relative flex flex-1 flex-col overflow-hidden md:flex-row">
        <DashboardBackground />

        <main className="relative z-10 min-w-0 w-full flex-1 pb-24 transition-all duration-300 md:pb-0 md:pl-20 lg:pl-64">
          <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 md:px-8 md:pb-16 md:pt-7 lg:px-10">
            {children}
          </div>
        </main>

        <PublishWizard />
        <MemoryViewModal />
      </div>
      <div className="relative z-10 md:pl-20 lg:pl-64">
        <LandingFooter />
      </div>
    </div>
  );
}
