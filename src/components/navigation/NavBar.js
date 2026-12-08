"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import BrandLogo from "@/components/ui/BrandLogo";
import { useAuth } from "@/context/AuthProvider";
import { isPublicRoute } from "@/lib/routes";
import { Plus, Home, Archive, Clock, Image as ImageIcon, Users, Sparkles, Globe, Settings, CreditCard, User, ChevronRight, Repeat2, LifeBuoy, LayoutGrid, X } from "lucide-react";

import { getFamilyBadgeCount, markFamilySeen, normalizeMediaUrl } from "@/services/backend";

// Tablet: the top bar's menu button opens the full sidebar as a drawer.
const OPEN_DRAWER_EVENT = "so:open-sidebar";
export function openSidebarDrawer() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_DRAWER_EVENT));
}

export default function NavBar() {
  const pathname = usePathname();
  const { isAuthenticated, profile, firebaseUser, getToken } = useAuth();
  const [pendingFamilyCount, setPendingFamilyCount] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Close the phone "More" sheet / tablet drawer with Escape.
  useEffect(() => {
    if (!isMoreOpen && !isDrawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsMoreOpen(false);
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMoreOpen, isDrawerOpen]);

  // Tablet drawer: open on request from the top bar; lock page scroll while open.
  useEffect(() => {
    const open = () => setIsDrawerOpen(true);
    window.addEventListener(OPEN_DRAWER_EVENT, open);
    return () => window.removeEventListener(OPEN_DRAWER_EVENT, open);
  }, []);
  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isDrawerOpen]);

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
    { name: "Profile", href: "/profile", icon: User },
  ];

  // Mobile bottom nav: the four most-used destinations around a central Publish button.
  // Everything else lives in the "More" sheet so nothing is unreachable on a phone.
  const familyItem = menuItems.find((item) => item.href === "/family");
  const mobileLeftItems = [menuItems[0], menuItems[1]]; // Home, Odyssey
  const mobileRightItems = [familyItem];
  const mobileMoreItems = [
    ...menuItems.filter((item) => !["/home", "/memories", "/family"].includes(item.href)),
    ...accountItems,
  ];
  const isMoreActive = mobileMoreItems.some((item) => pathname === item.href || pathname?.startsWith(`${item.href}/`));

  if (isPublicRoute(pathname) || !isAuthenticated) {
    return null;
  }

  const isActiveRoute = (href) => pathname === href || (href !== "/" && pathname?.startsWith(href));
  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=4A3AFF&color=fff`;
  const openPublish = () => {
    setIsMoreOpen(false);
    setIsDrawerOpen(false);
    window.dispatchEvent(new Event("openPublishModal"));
  };

  // Sidebar groups (laptop sidebar, tablet rail and tablet drawer).
  const byHref = (href) => [...menuItems, ...accountItems].find((item) => item.href === href);
  const sidebarGroups = [
    { label: "Your story", items: ["/home", "/memories", "/timeline", "/albums", "/insights", "/then-now"].map(byHref) },
    { label: "People", items: ["/family", "/discover"].map(byHref) },
    { label: "Account", items: ["/subscription", "/settings", "/support"].map(byHref) },
  ];

  /**
   * Sidebar link.
   *  variant "sidebar": tablet = icon with a small label underneath (touch-friendly rail),
   *                     laptop = icon + label in a row.
   *  variant "drawer":  always icon + label in a row (tablet drawer).
   */
  const renderItem = (item, { onClick, variant = "sidebar" } = {}) => {
    const active = isActiveRoute(item.href);
    const isDrawer = variant === "drawer";
    return (
      <Link
        key={item.name}
        href={item.href}
        onClick={() => {
          setIsDrawerOpen(false);
          onClick?.();
        }}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "group relative flex items-center rounded-xl transition-colors duration-200",
          isDrawer
            ? "h-11 w-full gap-3 px-3 text-[14px]"
            : "min-h-[56px] w-full flex-col justify-center gap-1 px-1 py-1.5 text-[11px] leading-tight lg:h-10 lg:min-h-0 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-0 lg:text-[14px]",
          active ? "font-semibold text-ink-900" : "font-medium text-ink-600 hover:bg-ink-900/[0.04] hover:text-ink-900"
        )}
      >
        {/* Active highlight slides between items */}
        {active && (
          <motion.span
            layoutId={isDrawer ? "drawer-active" : "sidebar-active"}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_2px_rgba(11,14,36,0.06),0_0_0_1px_rgba(11,14,36,0.06)]"
          />
        )}
        <item.icon
          size={isDrawer ? 18 : 20}
          strokeWidth={active ? 2.2 : 1.8}
          className={clsx("relative shrink-0 transition-colors lg:h-[18px] lg:w-[18px]", active ? "text-brand-500" : "text-ink-500 group-hover:text-ink-700")}
        />
        <span className={clsx("relative max-w-full truncate", !isDrawer && "text-center lg:text-left")}>{item.name}</span>
        {item.badge && (
          <>
            <span
              className={clsx(
                "relative ml-auto h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-semibold text-white animate-fade-in",
                isDrawer ? "flex" : "hidden lg:flex"
              )}
            >
              {item.badge}
            </span>
            {!isDrawer && <span className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white animate-fade-in lg:hidden" />}
          </>
        )}
      </Link>
    );
  };

  // Plan & storage card — content unchanged; shown in the laptop sidebar, tablet drawer and phone "More" sheet.
  const renderPlanCard = ({ onNavigate } = {}) => (
    <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-4 text-white">
      <div aria-hidden="true" className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.7),transparent)]" />
      <div className="relative flex items-center justify-between">
        <span className="text-[12px] font-semibold">Free Plan</span>
        <Link href="/subscription" onClick={onNavigate} className="text-[12px] font-semibold text-brand-300 transition hover:text-white">
          Upgrade &rarr;
        </Link>
      </div>
      <div className="relative my-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-[49%] rounded-full bg-gradient-to-r from-cobalt to-violet" />
      </div>
      <p className="relative text-[11px] text-white/55">7.4 GB of 15 GB used</p>
    </div>
  );

  const renderProfileRow = ({ onNavigate } = {}) => (
    <Link href="/profile" onClick={onNavigate} className="group flex items-center justify-between rounded-2xl p-2 transition hover:bg-ink-900/[0.04]">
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
          <p className="mt-0.5 truncate text-[11px] text-ink-500">{userEmail}</p>
        </div>
      </div>
      <ChevronRight size={14} className="ml-1 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" />
    </Link>
  );

  const renderMobileItem = (item, { onClick } = {}) => {
    const active = isActiveRoute(item.href);
    return (
      <Link
        key={item.name}
        href={item.href}
        onClick={() => {
          setIsMoreOpen(false);
          onClick?.();
        }}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "relative mx-auto flex h-12 w-16 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200",
          active ? "text-brand-500" : "text-ink-500 hover:text-ink-800"
        )}
      >
        <item.icon size={20} strokeWidth={active ? 2.2 : 1.8} />
        <span className={clsx("max-w-[64px] truncate text-center text-[11px]", active ? "font-semibold" : "font-medium")}>{item.name}</span>
        {active && <span className="absolute -top-2 h-[3px] w-6 rounded-full bg-brand-500" />}
        {item.badge && <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />}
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
        <div className="relative grid grid-cols-5 items-end px-1 pb-1.5 pt-2">
          {mobileLeftItems.map((item) => renderMobileItem(item))}
          <div className="relative -top-3 flex justify-center">
            <button
              type="button"
              onClick={openPublish}
              className="btn-gradient h-14 w-14 rounded-2xl active:scale-90"
              aria-label="Publish memory"
            >
              <Plus size={26} strokeWidth={2.4} />
            </button>
          </div>
          {mobileRightItems.map((item) =>
            renderMobileItem(item, { onClick: item.href === "/family" ? handleClearFamilyBadge : undefined })
          )}
          <button
            type="button"
            onClick={() => setIsMoreOpen((open) => !open)}
            aria-expanded={isMoreOpen}
            aria-controls="mobile-more-sheet"
            className={clsx(
              "relative mx-auto flex h-12 w-16 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200",
              isMoreActive || isMoreOpen ? "text-brand-500" : "text-ink-500 hover:text-ink-800"
            )}
          >
            <LayoutGrid size={20} strokeWidth={isMoreActive || isMoreOpen ? 2.2 : 1.8} />
            <span className={clsx("text-[11px]", isMoreActive ? "font-semibold" : "font-medium")}>More</span>
            {isMoreActive && <span className="absolute -top-2 h-[3px] w-6 rounded-full bg-brand-500" />}
          </button>
        </div>
      </nav>

      {/* Mobile "More" sheet */}
      {isMoreOpen && (
        <div className="fixed inset-0 z-[45] md:hidden" onClick={() => setIsMoreOpen(false)}>
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px] animate-fade-in" />
          <div
            id="mobile-more-sheet"
            role="dialog"
            aria-label="More destinations"
            onClick={(event) => event.stopPropagation()}
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+92px)] pt-3 shadow-[var(--shadow-lg)] animate-scale-up"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-200" />
            <Link
              href="/profile"
              onClick={() => setIsMoreOpen(false)}
              className="mb-3 flex items-center gap-3 rounded-2xl bg-ink-50 p-3"
            >
              <img
                src={userAvatar}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = avatarFallback;
                }}
                className="h-10 w-10 rounded-full object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink-900">{userName}</p>
                <p className="truncate text-[12px] text-ink-500">View your profile</p>
              </div>
              <ChevronRight size={16} className="text-ink-300" />
            </Link>
            <div className="mb-4">{renderPlanCard({ onNavigate: () => setIsMoreOpen(false) })}</div>
            <div className="grid grid-cols-3 gap-2">
              {mobileMoreItems
                .filter((item) => item.href !== "/profile")
                .map((item) => {
                  const active = isActiveRoute(item.href);
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsMoreOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={clsx(
                        "flex flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-4 text-center transition",
                        active
                          ? "border-brand-500/30 bg-brand-50 text-brand-600"
                          : "border-ink-900/[0.06] text-ink-700 hover:bg-ink-50"
                      )}
                    >
                      <item.icon size={20} strokeWidth={1.8} className={active ? "text-brand-500" : "text-ink-500"} />
                      <span className="text-[12.5px] font-medium leading-tight">{item.name}</span>
                    </Link>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar — tablet: labelled icon rail (88px) · laptop: full sidebar (256px) */}
      <nav
        aria-label="Primary"
        className={clsx(
          "fixed bottom-0 left-0 top-0 z-40 hidden w-[88px] flex-col border-r border-ink-900/[0.06] bg-ink-50/90 backdrop-blur-xl transition-opacity duration-300 md:flex lg:w-64",
          isModalOpen ? "pointer-events-none opacity-50" : ""
        )}
      >
        {/* Logo */}
        <Link href="/home" className="flex h-16 shrink-0 items-center justify-center px-4 lg:justify-start lg:px-5" aria-label="Spoken Odyssey home">
          <span className="hidden lg:block"><BrandLogo size="sm" /></span>
          <span className="lg:hidden"><BrandLogo size="sm" showWordmark={false} /></span>
        </Link>

        {/* Publish Memory Button */}
        <div className="px-3 pb-3 pt-1 lg:px-4 lg:pb-4">
          <button
            type="button"
            onClick={openPublish}
            className="btn-gradient group mx-auto h-11 w-12 rounded-xl text-[14px] lg:w-full"
            aria-label="Publish memory"
          >
            <Plus size={18} strokeWidth={2.4} className="transition-transform duration-300 group-hover:rotate-90" />
            <span className="hidden lg:block">Publish memory</span>
          </button>
        </div>

        {/* Grouped navigation (scrolls on short screens) */}
        <div className="hide-scrollbar flex w-full flex-1 flex-col gap-3 overflow-y-auto px-2 pb-4 lg:gap-5 lg:px-4">
          {sidebarGroups.map((group, index) => (
            <div key={group.label} className="space-y-0.5">
              <p className="mb-1.5 hidden px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500 lg:block">{group.label}</p>
              {index > 0 && <div className="mx-auto mb-2 h-px w-8 bg-ink-900/10 lg:hidden" aria-hidden="true" />}
              {group.items.filter(Boolean).map((item) =>
                renderItem(item, { onClick: item.href === "/family" ? handleClearFamilyBadge : undefined })
              )}
            </div>
          ))}
        </div>

        {/* Plan card & profile (laptop) */}
        <div className="mt-auto hidden border-t border-ink-900/[0.06] p-3 lg:block">
          <div className="mb-2">{renderPlanCard()}</div>
          {renderProfileRow()}
        </div>
      </nav>

      {/* Tablet drawer — the full sidebar, opened from the top bar's menu button */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[60] hidden md:block lg:hidden">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px] animate-fade-in" onClick={() => setIsDrawerOpen(false)} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-0 left-0 top-0 flex w-72 flex-col border-r border-ink-900/[0.06] bg-ink-50 shadow-[var(--shadow-lg)]"
          >
            <div className="flex h-16 shrink-0 items-center justify-between px-5">
              <Link href="/home" onClick={() => setIsDrawerOpen(false)} aria-label="Spoken Odyssey home">
                <BrandLogo size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close menu"
                className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-900/[0.05] hover:text-ink-900"
              >
                <X size={19} />
              </button>
            </div>

            <div className="px-4 pb-4 pt-1">
              <button type="button" onClick={openPublish} className="btn-gradient group h-11 w-full rounded-xl text-[14px]">
                <Plus size={18} strokeWidth={2.4} className="transition-transform duration-300 group-hover:rotate-90" />
                <span>Publish memory</span>
              </button>
            </div>

            <div className="hide-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4">
              {sidebarGroups.map((group) => (
                <div key={group.label} className="space-y-0.5">
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">{group.label}</p>
                  {group.items.filter(Boolean).map((item) =>
                    renderItem(item, { variant: "drawer", onClick: item.href === "/family" ? handleClearFamilyBadge : undefined })
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-ink-900/[0.06] p-3">
              <div className="mb-2">{renderPlanCard({ onNavigate: () => setIsDrawerOpen(false) })}</div>
              {renderProfileRow({ onNavigate: () => setIsDrawerOpen(false) })}
            </div>
          </motion.aside>
        </div>
      )}
    </>
  );
}
