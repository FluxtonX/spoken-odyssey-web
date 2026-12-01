"use client";

import Link from "next/link";
import { ArrowRight, Globe, ChevronDown } from "lucide-react";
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
    <footer className="relative isolate w-full overflow-hidden bg-[#030712] text-white pt-12 pb-7 sm:pt-16 sm:pb-8 lg:pt-20">
      {/* ── Panoramic Space Earth Background: footer.png ── */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none">
        <img
          src="/footer.png"
          alt="Spoken Odyssey Footer Background"
          className="w-full h-full object-cover object-[center_35%]"
        />
        {/* Subtle bottom dark gradient for clean text readability on rocky surface */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020510]/95 via-[#020510]/30 to-transparent pointer-events-none" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-start gap-9 md:grid-cols-2 md:gap-x-10 md:gap-y-12 lg:grid-cols-[minmax(180px,0.8fr)_minmax(390px,1.55fr)_minmax(270px,1fr)] lg:gap-10">
          
          {/* Left Column: Brand Logo & Tagline */}
          <div className="max-w-xs space-y-4 md:pr-4">
            <Link href="/" className="inline-flex items-center gap-3">
              {/* Glowing circular icon extracted cleanly */}
              <div className="relative h-11 w-11 sm:h-12 sm:w-12 overflow-hidden shrink-0">
                <img
                  src="/odysseyLogo.png"
                  alt="Spoken Odyssey"
                  className="absolute top-0 left-0 h-full w-auto max-w-none"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.28em] text-white/90">
                  S P O K E N
                </span>
                <span className="text-lg sm:text-xl font-black uppercase tracking-tight text-white">
                  ODYSSEY
                </span>
              </div>
            </Link>

            <div className="pt-2 space-y-0.5">
              <p className="text-base sm:text-lg font-medium text-white tracking-tight leading-snug">
                Every life is an Odyssey.
              </p>
              <p className="text-base sm:text-lg font-medium text-slate-400 tracking-tight leading-snug">
                Start capturing yours.
              </p>
            </div>
          </div>

          {/* Middle Nav Columns with Vertical Borders */}
          <div className="w-full">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 sm:gap-8 xl:gap-10">
              {navColumns.map((col) => (
                <div key={col.title}>
                  <h4 className="mb-3 text-sm font-bold text-white sm:mb-4">
                    {col.title}
                  </h4>
                  <ul className="space-y-2 sm:space-y-2.5">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="inline-flex min-h-7 items-center text-[13px] font-medium text-slate-300 transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

          </div>

          {/* Right Column: Newsletter Subscription */}
          <div className="w-full max-w-md space-y-2.5 md:col-span-2 lg:col-span-1">
            <h3 className="text-xl font-bold text-white sm:text-2xl">
              Stay in the <span className="text-[#3B82F6]">journey</span>
            </h3>
            <p className="max-w-sm text-sm font-normal leading-relaxed text-slate-300">
              Get product updates, new features and inspiring stories straight to your inbox.
            </p>

            <form onSubmit={handleSubscribe} className="grid grid-cols-1 items-stretch gap-2.5 pt-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input
                type="text"
                required
                maxLength={150}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                aria-label="Your full name"
                className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-[#081226]/80 px-4 py-2.5 text-sm text-white shadow-inner placeholder:text-slate-400 focus:border-[#6d7cff] focus:outline-none focus:ring-2 focus:ring-[#6d7cff]/30 backdrop-blur-sm sm:col-span-2"
              />
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                aria-label="Your email address"
                className="min-h-11 w-full rounded-xl border border-slate-700/70 bg-[#081226]/80 px-4 py-2.5 text-sm text-white shadow-inner placeholder:text-slate-400 focus:border-[#6d7cff] focus:outline-none focus:ring-2 focus:ring-[#6d7cff]/30 backdrop-blur-sm"
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0055FF] via-[#3346FF] to-[#7C3AED] px-5 py-2.5 text-sm font-bold text-white shadow-[0_4px_16px_rgba(0,85,255,0.4)] transition-opacity hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
              >
                <span>{isSubmitting ? "Submitting…" : "Subscribe"}</span>
                <ArrowRight size={14} strokeWidth={2.5} />
              </button>
            </form>
            {subscriptionStatus && (
              <p role="status" aria-live="polite" className="text-xs text-slate-200">
                {subscriptionStatus}
              </p>
            )}
          </div>

        </div>

        {/* ── Horizontal Divider ── */}
        <div className="my-7 border-t border-white/15 sm:my-9" />

        {/* ── Bottom Bar: Copyright, Legal Links, Badges & Language ── */}
        <div className="grid grid-cols-1 items-center gap-5 text-xs text-slate-400 lg:grid-cols-[auto_1fr_auto] lg:gap-6">
          
          {/* Copyright */}
          <p className="text-center font-normal text-slate-400 lg:text-left">
            &copy; 2026 Spoken Odyssey. All rights reserved.
          </p>

          {/* Legal Links with Pipe Separators */}
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 font-normal text-slate-400 lg:justify-start">
            <Link href="#" className="hover:text-white transition-colors">Privacy Policy</Link>
            <span className="text-slate-600">|</span>
            <Link href="#" className="hover:text-white transition-colors">Terms of Service</Link>
            <span className="text-slate-600">|</span>
            <Link href="#" className="hover:text-white transition-colors">Cookies</Link>
            <span className="text-slate-600">|</span>
            <Link href="#" className="hover:text-white transition-colors">Legal</Link>
            <span className="text-slate-600">|</span>
            <Link href="#" className="hover:text-white transition-colors">Sitemap</Link>
          </div>

          {/* Store Badges & Language Dropdown */}
          <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-end">
            {/* Google Play Badge */}
            <a
              href="#"
              aria-label="Get Spoken Odyssey on Google Play"
              className="inline-flex h-9 transition-transform hover:scale-105 active:scale-95"
            >
              <img
                src="/play-store-badge.svg"
                alt="Google Play"
                className="h-full w-auto object-contain"
              />
            </a>

            {/* App Store Badge */}
            <a
              href="#"
              aria-label="Download Spoken Odyssey on the App Store"
              className="inline-flex h-9 transition-transform hover:scale-105 active:scale-95"
            >
              <img
                src="/app-store-badge.svg"
                alt="App Store"
                className="h-full w-auto object-contain"
              />
            </a>

            {/* Language Dropdown Selector */}
            <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />

            <button
              type="button"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Globe size={15} className="text-slate-300" />
              <span>English</span>
              <ChevronDown size={14} className="text-slate-400" />
            </button>
          </div>

        </div>

      </div>
    </footer>
  );
}
