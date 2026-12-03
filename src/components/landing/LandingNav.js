"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, Search, ArrowRight } from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";

const links = [
  { label: "Home", href: "/" },
  { label: "Explore", href: "/explore" },
  { label: "For Families", href: "/for-families" },
  { label: "Store", href: "/store" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
];

/**
 * tone="dark" renders a dark-glass bar for pages that open on a dark hero;
 * it switches to the light bar once the visitor scrolls past the top.
 */
export default function LandingNav({ tone = "light" }) {
  const [open, setOpen] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    let previousScrollY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollingDown = currentScrollY > previousScrollY;

      setIsScrolled(currentScrollY > 24);

      if (currentScrollY < 80 || !scrollingDown) {
        setIsHidden(false);
      } else if (currentScrollY - previousScrollY > 4) {
        setIsHidden(true);
        setOpen(false);
      }

      previousScrollY = currentScrollY;
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const onDark = tone === "dark" && !isScrolled && !open;

  const isActive = (href) => pathname === href || (href !== "/" && pathname?.startsWith(href));

  return (
    <header
      className={`pointer-events-none fixed left-0 right-0 top-0 z-50 px-3 pt-3 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-6 sm:pt-4 ${
        isHidden ? "-translate-y-[140%]" : "translate-y-0"
      }`}
    >
      <div
        className={`pointer-events-auto mx-auto flex h-[60px] max-w-[1240px] items-center justify-between rounded-full border pl-5 pr-2 transition-all duration-500 sm:pl-6 ${
          onDark
            ? "border-white/10 bg-white/[0.06] backdrop-blur-xl"
            : isScrolled
              ? "border-[rgba(11,14,36,0.08)] bg-white/85 shadow-[0_12px_40px_-16px_rgba(11,14,36,0.28)] backdrop-blur-xl"
              : "border-[rgba(11,14,36,0.06)] bg-white/90 shadow-[0_8px_30px_-18px_rgba(11,14,36,0.3)] backdrop-blur-lg"
        }`}
      >
        <Link href="/" className="flex shrink-0 items-center" aria-label="Spoken Odyssey home">
          <BrandLogo tone={onDark ? "light" : "dark"} size="sm" />
        </Link>

        <nav className="hidden items-center gap-1 min-[1080px]:flex" aria-label="Primary">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.label}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                  onDark
                    ? active ? "text-white" : "text-white/60 hover:text-white"
                    : active ? "text-ink-900" : "text-ink-500 hover:text-ink-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="landing-nav-pill"
                    className={`absolute inset-0 rounded-full ${onDark ? "bg-white/10" : "bg-ink-900/[0.06]"}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-1.5 min-[1080px]:flex">
          <Link
            href="/search"
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${onDark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-ink-500 hover:bg-ink-900/[0.05] hover:text-ink-900"}`}
            aria-label="Search"
          >
            <Search size={17} strokeWidth={2} />
          </Link>
          <Link
            href="/auth"
            className={`rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors ${onDark ? "text-white/80 hover:text-white" : "text-ink-700 hover:text-ink-900"}`}
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className={`group h-11 px-5 text-[13.5px] ${onDark ? "inline-flex items-center gap-2 rounded-full bg-white font-semibold text-ink-900 transition hover:bg-white/90" : "btn-ink"}`}
          >
            Get started
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition min-[1080px]:hidden ${onDark ? "text-white hover:bg-white/10" : "text-ink-700 hover:bg-ink-900/[0.05]"}`}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto mx-auto mt-2 max-w-[1240px] overflow-hidden rounded-3xl border border-[rgba(11,14,36,0.08)] bg-white/95 p-2 shadow-[0_24px_60px_-20px_rgba(11,14,36,0.35)] backdrop-blur-xl min-[1080px]:hidden"
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-[15px] font-medium transition-colors ${
                    isActive(link.href) ? "bg-ink-900/[0.05] text-ink-900" : "text-ink-600 hover:bg-ink-900/[0.03]"
                  }`}
                >
                  {link.label}
                  <ArrowRight size={15} className="text-ink-300" />
                </Link>
              ))}
              <Link
                href="/search"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-2xl px-4 py-3.5 text-[15px] font-medium text-ink-600 hover:bg-ink-900/[0.03]"
              >
                <Search size={16} />
                Search
              </Link>
            </nav>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[rgba(11,14,36,0.06)] p-2 pt-3">
              <Link href="/auth" onClick={() => setOpen(false)} className="btn-ghost h-12 text-sm">
                Sign in
              </Link>
              <Link href="/signup" onClick={() => setOpen(false)} className="btn-ink h-12 text-sm">
                Get started
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
