"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";

export default function AuthLayout({ children, view = "login" }) {
  const isSignUp = view === "signup";

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-white text-ink-800 antialiased md:flex-row">
      {/* Left — editorial panel (md+) */}
      <aside className="relative isolate hidden min-h-screen overflow-hidden bg-ink-950 text-white md:flex md:w-[46%] md:flex-col md:justify-between md:p-10 lg:w-1/2 lg:p-14">
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          <img
            src={isSignUp ? "/brand/auth-signup.jpg" : "/families/hero-astronaut.png"}
            alt=""
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-ink-950/40" />
          <div className="absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.45),transparent)] blur-2xl" />
        </div>

        <Link href="/" className="inline-flex w-fit items-center transition-opacity hover:opacity-90" aria-label="Spoken Odyssey home">
          <BrandLogo tone="light" size="md" />
        </Link>

        <div className="max-w-md">
          <h2 className="text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] lg:text-[52px]">
            Your life deserves
            <span className="font-display block italic text-white/75">to be remembered truthfully.</span>
          </h2>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/65">
            Join thousands preserving their voice, stories, and memories for the generations who come after them.
          </p>

          <figure className="mt-10 rounded-[24px] border border-white/10 bg-white/[0.07] p-6 backdrop-blur-xl">
            <blockquote className="font-display text-[20px] leading-[1.35] text-white/90">
              &ldquo;I started recording my life story for my children. Now, two years later, I have 400 memories that will outlast me. This is the greatest gift I&apos;ve ever given my family.&rdquo;
            </blockquote>
            <figcaption className="mt-5 flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold">E</span>
              <span>
                <span className="block text-[13px] font-semibold leading-none">Eleanor Voss</span>
                <span className="mt-1 block text-[12px] text-white/55">Retired teacher &middot; 71</span>
              </span>
            </figcaption>
          </figure>
        </div>
      </aside>

      {/* Right — forms */}
      <main className="relative flex min-h-screen flex-1 flex-col bg-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(74,58,255,0.06),transparent)]" />

        <div className="relative flex items-center justify-between px-6 pt-6 md:px-10 md:pt-8">
          <Link href="/" className="md:hidden" aria-label="Spoken Odyssey home">
            <BrandLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium text-ink-500 transition hover:bg-ink-50 hover:text-ink-900"
          >
            <ArrowLeft size={15} />
            Back to home
          </Link>
        </div>

        <div className="relative flex flex-1 flex-col justify-center px-6 pb-16 pt-10 md:px-12 lg:px-20">
          {children}
        </div>
      </main>
    </div>
  );
}
