"use client";

import { motion } from "framer-motion";

const ease = [0.16, 1, 0.3, 1];

export default function RicherLifeSection() {
  return (
    <section className="relative bg-white px-3 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.9, ease }}
        className="relative mx-auto flex min-h-[560px] max-w-[1400px] items-center overflow-hidden rounded-[36px] md:min-h-0 md:aspect-[2170/860]"
      >
        <img
          src="/rich life.png"
          alt="Moments from a richer life, gathered together"
          className="absolute inset-0 h-full w-full object-cover object-[72%_center] md:object-center"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent md:from-white/95 md:via-white/60 md:to-transparent" />

        <div className="relative z-10 w-full px-7 py-14 sm:px-12 lg:px-16">
          <div className="max-w-[400px]">
            <p className="eyebrow">More than memories</p>
            <h2 className="mt-4 text-[44px] font-semibold leading-[0.98] tracking-[-0.04em] text-ink-900 sm:text-[64px]">
              A richer
              <span className="font-display italic text-brand-500"> life.</span>
            </h2>
            <p className="mt-6 text-[16px] leading-relaxed text-ink-600 sm:text-[17px]">
              Spoken Odyssey helps you capture everyday moments and life&apos;s biggest milestones, understand your story, and keep it alive for the people who matter most.
            </p>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
