"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { useAuth } from "@/context/AuthProvider";
import { isPublicRoute } from "@/lib/routes";
import { Plus, Home, Archive, Clock, Image as ImageIcon, Users, Sparkles, Globe, Settings, CreditCard, User, ChevronRight, Repeat2, LifeBuoy } from "lucide-react";

import { getFamilyInvitations, getFamilySharedMemories, getFamilyBadgeCount, markFamilySeen, normalizeMediaUrl } from "@/services/backend";

export default function NavBar() {
  const pathname = usePathname();
  const { isAuthenticated, profile, firebaseUser, getToken } = useAuth();
  const [pendingFamilyCount, setPendingFamilyCount] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const userName = profile?.displayName || profile?.name || firebaseUser?.displayName || "User";
  const userEmail = profile?.email || firebaseUser?.email || "";
  const rawAvatar = profile?.avatarUrl || profile?.avatar || profile?.photoURL || profile?.image;
  const userAvatar = rawAvatar ? normalizeMediaUrl(rawAvatar) : `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=4A3AFF&color=fff`;

  const handleClearFamilyBadge = async () => {
    setPendingFamilyCount(0);
    try {
      if (isAuthenticated && firebaseUser) {
        const token = await getToken();
        if (token) {
          await markFamilySeen(token);
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    async function loadFamilyBadgeCount() {
      if (!isAuthenticated || !firebaseUser) {
        setPendingFamilyCount(0);
        return;
      }
      try {
        const token = await getToken();
        if (token) {
          const badgeData = await getFamilyBadgeCount(token);
          const count = typeof badgeData === "number" ? badgeData : (badgeData?.count || 0);

          if (pathname === "/family" || pathname?.startsWith("/family")) {
            setPendingFamilyCount(0);
            await markFamilySeen(token);
          } else {
            setPendingFamilyCount(count);
          }
        }
      } catch (err) {
        console.warn("Could not load family badge count for NavBar:", err);
      }
    }

    loadFamilyBadgeCount();
    window.addEventListener("familyActivityUpdated", loadFamilyBadgeCount);
    return () => window.removeEventListener("familyActivityUpdated", loadFamilyBadgeCount);
  }, [pathname, isAuthenticated, firebaseUser, getToken]);

  // Listen for modal open/close events
  useEffect(() => {
    const handleModalOpen = () => setIsModalOpen(true);
    const handleModalClose = () => setIsModalOpen(false);

    window.addEventListener('modal-open', handleModalOpen);
    window.addEventListener('modal-close', handleModalClose);

    return () => {
      window.removeEventListener('modal-open', handleModalOpen);
      window.removeEventListener('modal-close', handleModalClose);
    };
  }, []);

  const menuItems = [
    { name: "Home", href: "/home", icon: Home },
    { name: "Odyssey", href: "/memories", icon: Archive },
    { name: "Discover", href: "/discover", icon: Globe },
    { name: "Albums", href: "/albums", icon: ImageIcon },
    { name: "Family", href: "/family", icon: Users, badge: pendingFamilyCount > 0 ? pendingFamilyCount : undefined },
    { name: "Timeline", href: "/timeline", icon: Clock },
    { name: "Insights", href: "/insights", icon: Sparkles },
    { name: "Then & Now", href: "/then-now", icon: Repeat2 },
  ];

  const accountItems = [
    { name: "Subscription", href: "/subscription", icon: CreditCard },
    { name: "Support", href: "/support", icon: LifeBuoy },
    { name: "Settings", href: "/settings", icon: Settings },
    { name: "My Profile", href: "/profile", icon: User },
  ];

  // For the mobile bottom nav, we just take the first 4 main items
  const mobileNavItems = [...menuItems.slice(0, 4), { name: "Support", href: "/support", icon: LifeBuoy }];

  if (isPublicRoute(pathname) || !isAuthenticated) {
    return null;
  }

  const isActiveRoute = (href) => pathname === href || (href !== "/" && pathname?.startsWith(href));
  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=4A3AFF&color=fff`;

  const renderItem = (item, { onClick } = {}) => {
    const active = isActiveRoute(item.href);
    return (
      <Link
        key={item.name}
        href={item.href}
        onClick={onClick}
        title={item.name}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "group relative mx-auto mb-0.5 flex h-10 w-12 items-center justify-center gap-3 rounded-xl text-[13.5px] transition-all duration-200 lg:mx-0 lg:w-full lg:justify-start lg:px-3",
          active
            ? "bg-white font-semibold text-ink-900 shadow-[0_1px_2px_rgba(11,14,36,0.06),0_0_0_1px_rgba(11,14,36,0.06)]"
            : "font-medium text-ink-500 hover:bg-ink-900/[0.04] hover:text-ink-900"
        )}
      >
        {active && <span className="absolute -left-3 top-1/2 hidden h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-500 lg:block" />}
        <item.icon
          size={18}
          strokeWidth={active ? 2.2 : 1.8}
          className={clsx("shrink-0 transition-colors", active ? "text-brand-500" : "text-ink-400 group-hover:text-ink-700")}
        />
        <span className="hidden truncate lg:block">{item.name}</span>
        {item.badge && (
          <>
            <span className="ml-auto hidden h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-500 px-1.5 text-[10.5px] font-semibold text-white animate-fade-in lg:flex">
              {item.badge}
            </span>
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white animate-fade-in lg:hidden" />
          </>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-ink-900/[0.06] bg-white/90 pb-safe shadow-[0_-8px_30px_-12px_rgba(11,14,36,0.18)] backdrop-blur-xl md:hidden"
      >
        <div className="relative flex items-center justify-around px-1 pb-1.5 pt-2">
          {mobileNavItems.map((item) => {
            const active = isActiveRoute(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex h-12 w-14 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200",
                  active ? "text-brand-500" : "text-ink-400 hover:text-ink-800"
                )}
              >
                <item.icon size={20} strokeWidth={active ? 2.2 : 1.8} />
                <span className={clsx("max-w-[56px] truncate text-center text-[10px]", active ? "font-semibold" : "font-medium")}>{item.name}</span>
                {active && <span className="absolute -top-2 h-[3px] w-6 rounded-full bg-brand-500" />}
              </Link>
            );
          })}
          <div className="relative -top-4 flex flex-col items-center">
            <button
              onClick={() => window.dispatchEvent(new Event("openPublishModal"))}
              className="btn-gradient h-14 w-14 rounded-2xl active:scale-90"
              aria-label="Publish Memory"
            >
              <Plus size={26} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </nav>

      {/* Desktop Sidebar */}
      <nav
        aria-label="Primary"
        className={clsx(
          "fixed bottom-0 left-0 top-0 z-40 hidden w-20 flex-col border-r border-ink-900/[0.06] bg-[#F9FAFC]/90 backdrop-blur-xl transition-all duration-300 md:flex lg:w-64",
          isModalOpen ? "pointer-events-none opacity-50" : ""
        )}
      >
        {/* Logo */}
        <Link href="/home" className="flex h-[72px] shrink-0 items-center justify-center px-5 lg:justify-start" aria-label="Spoken Odyssey home">
          <span className="hidden lg:block"><BrandLogo size="sm" /></span>
          <span className="lg:hidden"><BrandLogo size="sm" showWordmark={false} /></span>
        </Link>

        {/* Publish Memory Button */}
        <div className="px-4 pb-5 pt-1 lg:px-4">
          <button
            onClick={() => window.dispatchEvent(new Event("openPublishModal"))}
            className="btn-gradient group mx-auto h-11 w-12 rounded-xl text-[13.5px] lg:w-full"
            title="Publish Memory"
          >
            <Plus size={18} strokeWidth={2.4} className="transition-transform duration-300 group-hover:rotate-90" />
            <span className="hidden lg:block">Publish Memory</span>
          </button>
        </div>

        {/* Navigation Links */}
        <div className="hide-scrollbar flex w-full flex-1 flex-col overflow-y-auto px-4 pb-4">
          <p className="mb-2 hidden px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-ink-400 lg:block">Menu</p>
          <div className="mb-6">
            {menuItems.map((item) =>
              renderItem(item, { onClick: item.name === "Family" ? handleClearFamilyBadge : undefined })
            )}
          </div>

          <p className="mb-2 hidden px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-ink-400 lg:block">Account</p>
          <div className="mx-auto mb-2 h-px w-8 bg-ink-900/10 lg:hidden" />
          <div>{accountItems.map((item) => renderItem(item))}</div>
        </div>

        {/* Plan card & profile */}
        <div className="mt-auto hidden border-t border-ink-900/[0.06] p-3 lg:block">
          <div className="relative mb-2 overflow-hidden rounded-2xl bg-ink-950 p-4 text-white">
            <div aria-hidden="true" className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.7),transparent)]" />
            <div className="relative flex items-center justify-between">
              <span className="text-[12px] font-semibold">Free Plan</span>
              <Link href="/subscription" className="text-[12px] font-semibold text-brand-300 transition hover:text-white">
                Upgrade &rarr;
              </Link>
            </div>
            <div className="relative my-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[49%] rounded-full bg-gradient-to-r from-cobalt to-violet" />
            </div>
            <p className="relative text-[11px] text-white/55">7.4 GB of 15 GB used</p>
          </div>

          <Link href="/profile" className="group flex items-center justify-between rounded-2xl p-2 transition hover:bg-ink-900/[0.04]">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={userAvatar}
                alt={userName}
                onError={(e) => {
                  e.currentTarget.src = avatarFallback;
                }}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-white"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight text-ink-900">{userName}</p>
                <p className="mt-0.5 truncate text-[11px] text-ink-400">{userEmail}</p>
              </div>
            </div>
            <ChevronRight size={14} className="ml-1 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" />
          </Link>
        </div>
      </nav>
    </>
  );
}
