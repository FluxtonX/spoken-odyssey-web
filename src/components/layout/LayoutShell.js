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
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
      <div className="w-8 h-8 rounded-full border-4 border-[var(--brand)] border-t-transparent animate-spin" />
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

        <main className="relative z-10 min-w-0 w-full flex-1 pb-20 transition-all duration-300 md:pb-0 md:pl-24 lg:pl-64">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 md:px-8 md:pb-12 md:pt-8">
            {children}
          </div>
        </main>

        <PublishWizard />
        <MemoryViewModal />
      </div>
      <LandingFooter />
    </div>
  );
}
