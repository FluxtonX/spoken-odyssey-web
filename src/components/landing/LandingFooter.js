"use client";

import Link from "next/link";
import { ArrowRight, Globe, ChevronDown, ArrowUpRight } from "lucide-react";
import useNewsletterSignup from "@/hooks/useNewsletterSignup";

export default function LandingFooter() {
  const { fullName, email, subscriptionStatus, isSubmitting, setFullName, setEmail, handleSubscribe } = useNewsletterSignup();

  const navColumns = [
    {
      title: "Product",
      links: [
        { label: "How it works", href: "/how-it-works" },
        { label: "Explore", href: "/explore" },
        { label: "For Families", href: "/for-families" },
        { label: "Store", href: "/store" },
        { label: "Pricing", href: "/pricing" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "About Us", href: "/about" },
        { label: "Our Mission", href: "/about" },
        { label: "Blog", href: "#" },
        { label: "Careers", href: "#" },
      ],
    },
    {
      title: "Support",
      links: [
        { label: "Help Centre", href: "/support" },
        { label: "Contact Us", href: "/support" },
        { label: "FAQs", href: "#" },
        { label: "System Status", href: "#" },
      ],
    },
  ];

  return (
    <footer className="relative isolate w-full overflow-hidden bg-ink-950 text-white">
      {/* Horizon artwork */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 select-none">
        <img src="/footer.png" alt="" className="h-full w-full object-cover object-[center_30%] opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950 via-ink-950/70 to-ink-950" />
      </div>

      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        {/* Newsletter band */}
        <div className="grid grid-cols-1 gap-10 border-b border-white/10 py-16 lg:grid-cols-2 lg:items-end lg:py-20">
          <div>
            <h3 className="text-[36px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[48px]">
              Stay in the
              <span className="font-display italic text-white/60"> journey.</span>
            </h3>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/60">
              Product updates, new features and inspiring stories — straight to your inbox.
            </p>
          </div>

          <div>
            <form onSubmit={handleSubscribe} className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
              <input
                type="text"
                required
                maxLength={150}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                aria-label="Your full name"
                className="h-12 w-full rounded-full border border-white/12 bg-white/[0.06] px-5 text-[14px] text-white placeholder:text-white/40 backdrop-blur-md transition focus:border-white/35 focus:outline-none focus:ring-4 focus:ring-white/10"
              />
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Your email address"
                className="h-12 w-full rounded-full border border-white/12 bg-white/[0.06] px-5 text-[14px] text-white placeholder:text-white/40 backdrop-blur-md transition focus:border-white/35 focus:outline-none focus:ring-4 focus:ring-white/10"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14px] font-semibold text-ink-900 transition hover:bg-white/90 disabled:cursor-wait disabled:opacity-70"
              >
                <span>{isSubmitting ? "Subscribing…" : "Subscribe"}</span>
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>
            {subscriptionStatus && (
              <p role="status" aria-live="polite" className="mt-3 text-[13px] text-white/75">
                {subscriptionStatus}
              </p>
            )}
          </div>
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-2 gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="Spoken Odyssey home">
              <img src="/brand/odyssey-mark.png" alt="" className="h-11 w-11 object-contain" />
              <span className="leading-none">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.42em] text-white/60">Spoken</span>
                <span className="mt-1 block text-[19px] font-semibold uppercase tracking-[0.04em]">Odyssey</span>
              </span>
            </Link>
            <p className="font-display mt-6 max-w-xs text-[24px] leading-[1.2] text-white/85">
              Every life is an Odyssey.
              <span className="block text-white/45">Start capturing yours.</span>
            </p>
          </div>

          {navColumns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/40">{col.title}</h4>
              <ul className="mt-5 space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-[14px] text-white/70 transition-colors hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight size={12} className="opacity-0 transition-opacity group-hover:opacity-60" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-6 border-t border-white/10 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 text-[12.5px] text-white/45 sm:flex-row sm:items-center sm:gap-6">
            <p>&copy; 2026 Spoken Odyssey. All rights reserved.</p>
            <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legal">
              {["Privacy Policy", "Terms of Service", "Cookies", "Legal", "Sitemap"].map((label) => (
                <Link key={label} href="#" className="transition-colors hover:text-white">
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a href="#" aria-label="Get Spoken Odyssey on Google Play" className="inline-flex h-10 opacity-85 transition hover:opacity-100">
              <img src="/play-store-badge.svg" alt="Google Play" className="h-full w-auto object-contain" />
            </a>
            <a href="#" aria-label="Download Spoken Odyssey on the App Store" className="inline-flex h-10 opacity-85 transition hover:opacity-100">
              <img src="/app-store-badge.svg" alt="App Store" className="h-full w-auto object-contain" />
            </a>
            <div className="mx-1 hidden h-5 w-px bg-white/15 sm:block" />
            <button
              type="button"
              className="flex h-10 items-center gap-1.5 rounded-full border border-white/12 px-4 text-[12.5px] font-medium text-white/70 transition-colors hover:text-white"
            >
              <Globe size={14} />
              <span>English</span>
              <ChevronDown size={13} className="text-white/40" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
