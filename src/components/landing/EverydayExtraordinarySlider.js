"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";

// Life chapters shown in the landing slider (optimised 3:4 crops in /landing/chapters-hd).
const CHAPTERS = [
  { id: "family", title: "Family", subtitle: "The people who matter most", image: "/landing/chapters-hd/family.jpg" },
  { id: "travel", title: "Travel", subtitle: "The places that stay with you", image: "/landing/chapters-hd/travel.jpg" },
  { id: "birthdays", title: "Birthdays", subtitle: "The milestones you celebrate", image: "/landing/chapters-hd/birthdays.jpg" },
  { id: "concerts", title: "Concerts", subtitle: "The experiences you never forget", image: "/landing/chapters-hd/concerts.jpg" },
  { id: "pets", title: "Pets", subtitle: "The companions by your side", image: "/landing/chapters-hd/pets.jpg" },
  { id: "weddings", title: "Weddings", subtitle: "The moments you cherish", image: "/landing/chapters-hd/weddings.jpg" },
  { id: "together", title: "Together", subtitle: "Nights shared around the fire", image: "/landing/chapters-hd/together.jpg" },
  { id: "sports", title: "Sports", subtitle: "The passions that make you feel alive", image: "/landing/chapters-hd/sports.jpg" },
  { id: "journeys", title: "Journeys", subtitle: "The memories made along the way", image: "/landing/chapters-hd/journeys.jpg" },
  { id: "cities", title: "Cities", subtitle: "The streets that shaped you", image: "/landing/chapters-hd/cities.jpg" },
  { id: "adventures", title: "Adventures", subtitle: "The places you explore", image: "/landing/chapters-hd/adventures.jpg" },
];

export default function EverydayExtraordinarySlider() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef(null);
  const [cardWidth, setCardWidth] = useState(0);
  const [visibleCount, setVisibleCount] = useState(4);
  const gap = 20;

  const total = CHAPTERS.length;
  const maxIndex = Math.max(0, total - visibleCount);

  const updateDimensions = useCallback(() => {
    if (!containerRef.current) return;
    const containerWidth = containerRef.current.clientWidth;
    let count = 4;
    if (window.innerWidth < 640) {
      count = 1;
      setCardWidth(containerWidth * 0.78);
    } else if (window.innerWidth < 1024) {
      count = 2;
      setCardWidth((containerWidth - gap) / 2.3);
    } else {
      count = 4;
      setCardWidth((containerWidth - 3 * gap) / 4.25);
    }
    setVisibleCount(count);
  }, [gap]);

  useEffect(() => {
    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, [updateDimensions]);

  // Clamp on render so a resize (fewer/more visible cards) never strands the slider.
  const index = Math.min(currentIndex, maxIndex);

  const handlePrev = () => setCurrentIndex(index > 0 ? index - 1 : maxIndex);
  const handleNext = () => setCurrentIndex(index < maxIndex ? index + 1 : 0);

  const progress = maxIndex === 0 ? 1 : (index + 1) / (maxIndex + 1);

  return (
    <section className="relative overflow-hidden bg-white py-24 sm:py-32">
      <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">For every chapter of life</p>
            <h2 className="mt-4 text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-900 sm:text-[56px]">
              From the everyday
              <span className="font-display block text-ink-500 italic">to the extraordinary.</span>
            </h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-500">
              Capture the moments that matter most — wherever life takes you.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={handlePrev}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-ink-900/10 bg-white text-ink-800 transition hover:border-ink-900/25 hover:bg-ink-50 active:scale-95"
              aria-label="Previous chapters"
            >
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-900 text-white transition hover:bg-ink-800 active:scale-95"
              aria-label="Next chapters"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>

        <div className="overflow-visible" ref={containerRef}>
          <motion.div
            className="flex"
            style={{ gap: `${gap}px` }}
            animate={{ x: -(index * (cardWidth + gap)) }}
            transition={{ type: "spring", stiffness: 220, damping: 30, mass: 0.8 }}
          >
            {CHAPTERS.map((chapter, index) => (
              <article
                key={chapter.id}
                style={{ width: cardWidth ? `${cardWidth}px` : "23%", flexShrink: 0 }}
                className="group relative aspect-[3/4] select-none overflow-hidden rounded-[28px] bg-ink-100"
              >
                <img
                  src={chapter.image}
                  alt={chapter.title}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
                  loading="lazy"
                  draggable={false}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/10 to-transparent" />
                <div className="absolute left-5 top-5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium tracking-wide text-white backdrop-blur-md">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <h3 className="font-display text-[34px] leading-none text-white">{chapter.title}</h3>
                  <p className="mt-2 text-[14px] text-white/75">{chapter.subtitle}</p>
                </div>
              </article>
            ))}
          </motion.div>
        </div>

        <div className="mt-10 flex items-center gap-4">
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink-900/[0.07]">
            <motion.div
              className="h-full rounded-full bg-ink-900"
              animate={{ width: `${progress * 100}%` }}
              transition={{ type: "spring", stiffness: 200, damping: 30 }}
            />
          </div>
          <span className="font-mono text-[12px] tabular-nums text-ink-400">
            {String(index + 1).padStart(2, "0")} / {String(maxIndex + 1).padStart(2, "0")}
          </span>
        </div>
      </div>
    </section>
  );
}
