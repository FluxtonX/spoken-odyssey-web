"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BarChart3,
  Camera,
  Check,
  Clock3,
  Gem,
  Globe2,
  Hourglass,
  Images,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  Maximize2,
  Mic,
  Pause,
  Play,
  Repeat2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Users,
  X,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import LandingNav from "./LandingNav";
import HeroSignInCard from "./HeroSignInCard";
import RicherLifeSection from "./RicherLifeSection";
import EverydayExtraordinarySlider from "./EverydayExtraordinarySlider";

const ease = [0.16, 1, 0.3, 1];

const portraits = [
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=160&q=80",
  "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=160&q=80",
  "https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=160&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&q=80",
];

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

function Reveal({ children, className = "", delay = 0, y = 28 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, accent, description, align = "left", light = false }) {
  const centered = align === "center";
  return (
    <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <p className={`eyebrow ${light ? "!text-brand-300" : ""}`}>{eyebrow}</p>
      <h2
        className={`mt-4 text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[56px] ${
          light ? "text-white" : "text-ink-900"
        }`}
      >
        {title}
        {accent && (
          <span className={`font-display block italic ${light ? "text-white/60" : "text-ink-400"}`}>{accent}</span>
        )}
      </h2>
      {description && (
        <p
          className={`mt-6 text-[16px] leading-relaxed sm:text-[17px] ${centered ? "mx-auto max-w-xl" : "max-w-lg"} ${
            light ? "text-white/65" : "text-ink-500"
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

function Waveform({ bars = 36, playing = false, className = "", barClassName = "bg-white" }) {
  const heights = Array.from({ length: bars }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 1.7) * 58 + Math.cos(i * 0.6) * 18)));
  return (
    <div className={`flex items-center gap-[3px] ${className}`} aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-full ${barClassName} ${playing ? "animate-eq" : ""}`}
          style={{ height: `${Math.min(h, 100)}%`, animationDelay: `${(i % 9) * 0.09}s` }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function HeroSection() {
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoTime, setVideoTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const videoRef = useRef(null);
  const playerRef = useRef(null);

  useEffect(() => {
    if (!isVideoOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsVideoOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    const video = videoRef.current;
    if (video) {
      video.play().catch(() => setIsVideoPlaying(false));
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isVideoOpen]);

  const closeVideo = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setVideoTime(0);
    setIsVideoPlaying(false);
    setIsVideoOpen(false);
  };

  const seekVideo = (offset) => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = Math.min(video.duration || 0, Math.max(0, video.currentTime + offset));
    video.currentTime = nextTime;
    setVideoTime(nextTime);
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => setIsVideoPlaying(false));
    } else {
      video.pause();
    }
  };

  const stopVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
    setVideoTime(0);
  };

  const toggleFullscreen = async () => {
    const player = playerRef.current;
    const video = videoRef.current;
    if (document.fullscreenElement) {
      await document.exitFullscreen?.();
    } else if (video?.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    } else {
      await player?.requestFullscreen?.();
    }
  };

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${remainingSeconds}`;
  };

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink-950 text-white">
        {/* Horizon artwork anchored to the bottom */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[62%] select-none sm:h-[68%] lg:h-[72%]">
          <img src="/explore.png" alt="" className="h-full w-full object-cover object-[78%_bottom]" />
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950 via-ink-950/30 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/90 via-ink-950/30 to-transparent" />
        </div>

        {/* Starfield + aurora */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 mix-blend-screen">
          <div className="absolute -left-[10%] -top-[20%] h-[70%] w-[60%] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.45),transparent)] blur-3xl" />
          <div className="absolute -right-[10%] top-[5%] h-[55%] w-[45%] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(47,107,255,0.30),transparent)] blur-3xl [animation-delay:-6s]" />
          <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(1px_1px_at_20px_30px,#fff,transparent),radial-gradient(1px_1px_at_120px_80px,rgba(255,255,255,0.7),transparent),radial-gradient(1px_1px_at_200px_150px,rgba(255,255,255,0.5),transparent),radial-gradient(1.5px_1.5px_at_320px_40px,#fff,transparent)] [background-size:360px_200px]" />
        </div>

        <div className="relative mx-auto grid min-h-[100svh] max-w-[1240px] grid-cols-1 items-center gap-12 px-5 pb-40 pt-32 sm:px-8 lg:min-h-[920px] lg:grid-cols-12 lg:gap-10 lg:pb-48 lg:pt-36">
          <motion.div
            className="lg:col-span-7"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-1.5 pl-1.5 pr-4 text-[12.5px] text-white/80 backdrop-blur-md">
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink-900">Private</span>
              It&apos;s your journey — told in your own voice
            </div>

            <h1 className="mt-8 text-[52px] font-semibold leading-[0.95] tracking-[-0.045em] sm:text-[76px] lg:text-[88px]">
              Collect life
              <br />
              experiences.
              <span className="font-display mt-2 block bg-gradient-to-r from-[#9DB8FF] via-[#C7B8FF] to-[#F0C9FF] bg-clip-text pb-2 italic text-transparent">
                Cherish forever.
              </span>
            </h1>

            <p className="mt-7 max-w-[520px] text-[17px] leading-relaxed text-white/70 sm:text-[18px]">
              A private space to capture, organise and share the moments, people and stories that make your life unique — and keep them alive for generations.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="group inline-flex h-14 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-ink-900 shadow-[0_20px_50px_-12px_rgba(155,77,255,0.55)] transition hover:-translate-y-0.5 hover:bg-white/95"
              >
                Start your Odyssey
                <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <button
                type="button"
                onClick={() => setIsVideoOpen(true)}
                className="group inline-flex h-14 items-center gap-3 rounded-full border border-white/15 bg-white/[0.06] pl-2 pr-6 text-[15px] font-medium text-white backdrop-blur-md transition hover:bg-white/[0.12]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition group-hover:scale-105 group-hover:bg-white/25">
                  <Play size={14} className="ml-0.5 fill-white" />
                </span>
                See how it works
              </button>
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-white/60">
              <span className="flex items-center gap-2"><Lock size={14} className="text-white/80" /> Private by default</span>
              <span className="flex items-center gap-2"><Users size={14} className="text-white/80" /> You choose who sees what</span>
              <span className="flex items-center gap-2"><InfinityIcon size={14} className="text-white/80" /> Built for generations</span>
            </div>
          </motion.div>

          <motion.div
            className="flex justify-center lg:col-span-5 lg:justify-end"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15, ease }}
          >
            <HeroSignInCard />
          </motion.div>
        </div>

        {/* Soft fade into the page */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-white" />
      </section>

      {isVideoOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-ink-950/90 p-3 backdrop-blur-xl sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeVideo();
          }}
        >
          <div
            ref={playerRef}
            role="dialog"
            aria-modal="true"
            aria-label="How Spoken Odyssey works video player"
            className="w-full max-w-6xl overflow-hidden rounded-[28px] border border-white/10 bg-ink-950 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)] animate-scale-up"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 text-white sm:px-7">
              <div>
                <p className="font-display text-[22px] leading-none">How Spoken Odyssey works</p>
                <p className="mt-1.5 text-xs text-white/50">Play, pause, or jump through the film</p>
              </div>
              <button
                type="button"
                onClick={closeVideo}
                aria-label="Close video"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <video
              ref={videoRef}
              src="/howitworks/spoken-odyssey-platform.mp4"
              playsInline
              preload="metadata"
              onPlay={() => setIsVideoPlaying(true)}
              onPause={() => setIsVideoPlaying(false)}
              onTimeUpdate={(event) => setVideoTime(event.currentTarget.currentTime)}
              onLoadedMetadata={(event) => setVideoDuration(event.currentTarget.duration)}
              onEnded={() => setIsVideoPlaying(false)}
              className="mx-auto block max-h-[calc(100dvh-190px)] w-full bg-black object-contain sm:max-h-[calc(100dvh-230px)]"
            >
              Your browser does not support video playback.
            </video>

            <div className="px-4 pb-4 pt-3 text-white sm:px-7 sm:pb-6">
              <div className="flex items-center gap-3">
                <span className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-white/60">{formatTime(videoTime)}</span>
                <input
                  type="range"
                  min="0"
                  max={videoDuration || 0}
                  step="0.1"
                  value={Math.min(videoTime, videoDuration || 0)}
                  onChange={(event) => {
                    const nextTime = Number(event.target.value);
                    if (videoRef.current) videoRef.current.currentTime = nextTime;
                    setVideoTime(nextTime);
                  }}
                  aria-label="Video position"
                  className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#A9A1FF]"
                />
                <span className="w-12 shrink-0 font-mono text-[11px] tabular-nums text-white/60">{formatTime(videoDuration)}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button type="button" onClick={() => seekVideo(-10)} aria-label="Go back 10 seconds" className="flex h-12 min-w-14 items-center justify-center gap-1 rounded-full px-3 text-white/80 transition hover:bg-white/10">
                  <SkipBack size={18} />
                  <span className="text-xs font-medium">10</span>
                </button>
                <button type="button" onClick={togglePlayback} aria-label={isVideoPlaying ? "Pause video" : "Play or resume video"} className="flex h-12 min-w-28 items-center justify-center gap-2 rounded-full bg-white px-5 text-ink-900 transition hover:bg-white/90">
                  {isVideoPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                  <span className="text-sm font-semibold">{isVideoPlaying ? "Pause" : "Play"}</span>
                </button>
                <button type="button" onClick={stopVideo} aria-label="Stop and return to the beginning" className="flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10">
                  <Square size={16} fill="currentColor" />
                </button>
                <button type="button" onClick={() => seekVideo(10)} aria-label="Go forward 10 seconds" className="flex h-12 min-w-14 items-center justify-center gap-1 rounded-full px-3 text-white/80 transition hover:bg-white/10">
                  <span className="text-xs font-medium">10</span>
                  <SkipForward size={18} />
                </button>
                <button type="button" onClick={toggleFullscreen} aria-label="View video fullscreen" className="flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10">
                  <Maximize2 size={17} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Highlights                                                          */
/* ------------------------------------------------------------------ */

const HIGHLIGHTS = [
  { icon: Camera, title: "Your moments, your way", description: "Capture voice, video, photos and written memories." },
  { icon: Lock, title: "Private and secure", description: "Your stories stay in your control. Only you choose who sees them." },
  { icon: Users, title: "More than social media", description: "No likes or followers. A meaningful space for real life." },
  { icon: InfinityIcon, title: "For today and generations", description: "Keep your story alive for family and future generations." },
  { icon: Gem, title: "A more connected world", description: "Discover inspiring stories from people around the world." },
];

function HighlightsStrip() {
  return (
    <section className="relative bg-white">
      <div className="mx-auto max-w-[1240px] px-5 pb-8 pt-10 sm:px-8">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[28px] border border-ink-900/[0.07] bg-ink-900/[0.07] sm:grid-cols-2 lg:grid-cols-5">
          {HIGHLIGHTS.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 0.06} y={16} className="bg-white p-6 sm:p-7">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500">
                  <Icon size={18} strokeWidth={1.8} />
                </span>
                <h3 className="mt-5 text-[15px] font-semibold tracking-[-0.01em] text-ink-900">{item.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-500">{item.description}</p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Voice → Story showcase                                              */
/* ------------------------------------------------------------------ */

function StoryShowcase() {
  const [playing, setPlaying] = useState(true);

  return (
    <section className="relative overflow-hidden bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-16 px-5 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Reveal>
            <SectionHeading
              eyebrow="Voice first"
              title="Hear their story."
              accent="Not just read it."
              description="The way someone laughs, pauses, and tells a story is part of the memory. Record it once, and Spoken Odyssey turns it into a searchable, shareable chapter of your life."
            />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="mt-10 space-y-4">
              {[
                "Record voice, video, photos or written notes",
                "Transcripts make every spoken word searchable",
                "Tag the people who were there",
                "Share privately with family — or keep it just for you",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] text-ink-700">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="relative lg:col-span-7">
          <div className="relative aspect-[5/4] overflow-hidden rounded-[32px] bg-ink-100 shadow-[0_40px_100px_-40px_rgba(11,14,36,0.45)]">
            <img src="/herofourth.jpg" alt="A family walking on the beach at sunset" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />

            {/* Voice memory player */}
            <div className="absolute inset-x-4 bottom-4 rounded-[24px] border border-white/15 bg-ink-950/55 p-4 text-white backdrop-blur-xl sm:inset-x-6 sm:bottom-6 sm:p-5">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setPlaying((v) => !v)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-ink-900 transition hover:scale-105"
                  aria-label={playing ? "Pause preview" : "Play preview"}
                >
                  {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} className="ml-0.5" fill="currentColor" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-[14px] font-semibold">The summer we moved to the coast</p>
                    <span className="shrink-0 font-mono text-[11px] text-white/60">2:14</span>
                  </div>
                  <Waveform bars={48} playing={playing} className="mt-2 h-8" barClassName="bg-white/80" />
                </div>
              </div>
            </div>
          </div>

          {/* Floating transcript card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.35, ease }}
            className="absolute -right-2 top-8 hidden w-[290px] rounded-[22px] border border-ink-900/[0.06] bg-white p-5 shadow-[0_30px_70px_-30px_rgba(11,14,36,0.45)] sm:block lg:-right-8"
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
              <AudioLines size={14} /> Transcript
            </div>
            <p className="font-display mt-3 text-[21px] leading-[1.25] text-ink-900">
              &ldquo;We packed everything into that little blue car, and your grandfather sang the <span className="rounded bg-amber/25 px-1">whole way</span> there.&rdquo;
            </p>
          </motion.div>

          {/* Floating audience chip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.5, ease }}
            className="absolute -left-3 top-[42%] hidden items-center gap-3 rounded-full border border-ink-900/[0.06] bg-white py-2 pl-2 pr-5 shadow-[0_24px_60px_-24px_rgba(11,14,36,0.45)] md:flex lg:-left-10"
          >
            <div className="flex -space-x-2">
              {portraits.slice(0, 3).map((src) => (
                <img key={src} src={src} alt="" className="h-8 w-8 rounded-full border-2 border-white object-cover" />
              ))}
            </div>
            <div className="leading-tight">
              <p className="text-[12.5px] font-semibold text-ink-900">Shared with Family</p>
              <p className="text-[11px] text-ink-500">Only people you invite</p>
            </div>
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

const STEPS = [
  { title: "Capture", description: "Record a voice note, film a moment, upload photos, or simply write it down.", image: "/howitworks/card_capture_clean.jpg", icon: Mic },
  { title: "Enhance", description: "Transcripts, tags and dates turn raw recordings into stories you can search.", image: "/howitworks/card_enhance_clean.jpg", icon: Sparkles },
  { title: "Organise", description: "Albums and a living timeline give every memory its place in your story.", image: "/howitworks/card_upload_clean.jpg", icon: Images },
  { title: "Pass it on", description: "Share with your Family Space today and set up your legacy for tomorrow.", image: "/howitworks/card_share_clean.jpg", icon: Users },
];

function StepsSection() {
  return (
    <section className="relative bg-canvas py-24 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Four quiet steps." accent="A lifetime preserved." />
          </Reveal>
          <Reveal delay={0.1}>
            <Link href="/how-it-works" className="btn-ghost h-12 px-6 text-[14px]">
              Explore the details <ArrowUpRight size={16} />
            </Link>
          </Reveal>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title} delay={index * 0.08}>
                <article className="group h-full overflow-hidden rounded-[28px] border border-ink-900/[0.06] bg-white p-2 shadow-[var(--shadow-sm)] transition duration-500 hover:-translate-y-1 hover:shadow-[var(--shadow-lg)]">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-ink-100">
                    <img src={step.image} alt="" className="h-full w-full scale-[1.18] object-cover object-[center_18%] transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.24]" loading="lazy" />
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 font-mono text-[11px] font-medium text-ink-900 backdrop-blur">
                      0{index + 1}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2.5">
                      <Icon size={17} className="text-brand-500" strokeWidth={2} />
                      <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-ink-900">{step.title}</h3>
                    </div>
                    <p className="mt-2.5 text-[14px] leading-relaxed text-ink-500">{step.description}</p>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Feature bento                                                       */
/* ------------------------------------------------------------------ */

function BentoCard({ children, className = "", delay = 0, dark = false, flush = false }) {
  return (
    <Reveal delay={delay} className={className}>
      <div
        className={`group relative h-full overflow-hidden rounded-[28px] border ${flush ? "" : "p-7"} transition duration-500 hover:-translate-y-1 ${
          dark
            ? "border-white/5 bg-ink-950 text-white shadow-[0_30px_80px_-40px_rgba(11,14,36,0.8)]"
            : "border-ink-900/[0.06] bg-white shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-lg)]"
        }`}
      >
        {children}
      </div>
    </Reveal>
  );
}

function FeatureTitle({ icon: Icon, title, description, dark = false }) {
  return (
    <div className="relative">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${dark ? "bg-white/10 text-white" : "bg-brand-50 text-brand-500"}`}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <h3 className={`mt-5 text-[22px] font-semibold tracking-[-0.025em] ${dark ? "text-white" : "text-ink-900"}`}>{title}</h3>
      <p className={`mt-2 max-w-sm text-[14.5px] leading-relaxed ${dark ? "text-white/60" : "text-ink-500"}`}>{description}</p>
    </div>
  );
}

function FeatureBento() {
  const timeline = [
    { year: "1984", label: "Born in Porto" },
    { year: "2006", label: "First job" },
    { year: "2015", label: "Wedding day" },
    { year: "2026", label: "Today" },
  ];
  const bars = [38, 56, 44, 72, 60, 88, 70];

  return (
    <section className="relative bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Reveal>
          <SectionHeading
            align="center"
            eyebrow="Everything in one place"
            title="Built for the stories"
            accent="that outlive us."
            description="A complete home for your life story — thoughtfully designed tools for capturing, understanding and passing on what matters."
          />
        </Reveal>

        <div className="mt-16 grid auto-rows-[minmax(280px,auto)] grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* Voice */}
          <BentoCard dark className="md:col-span-2" delay={0}>
            <div aria-hidden="true" className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.55),transparent)] blur-2xl" />
            <div className="relative flex h-full flex-col justify-between gap-10 lg:flex-row lg:items-end">
              <FeatureTitle dark icon={Mic} title="Voice memories" description="Capture the sound of a life — stories, songs and laughter — with transcripts that make every word searchable." />
              <div className="flex h-28 w-full items-end gap-1.5 lg:w-[46%]">
                {Array.from({ length: 30 }, (_, i) => 25 + Math.round(Math.abs(Math.sin(i * 0.9)) * 70)).map((h, i) => (
                  <span key={i} className="flex-1 animate-eq rounded-full bg-gradient-to-t from-brand-500 to-[#B9A8FF]" style={{ height: `${h}%`, animationDelay: `${(i % 7) * 0.12}s` }} />
                ))}
              </div>
            </div>
          </BentoCard>

          {/* Family Space */}
          <BentoCard delay={0.06}>
            <FeatureTitle icon={Users} title="Family Space" description="A private circle for the people you love — invite, share and answer family questions together." />
            <div className="mt-8 flex items-center">
              <div className="flex -space-x-3">
                {portraits.map((src) => (
                  <img key={src} src={src} alt="" className="h-11 w-11 rounded-full border-[3px] border-white object-cover shadow-sm" loading="lazy" />
                ))}
              </div>
              <span className="ml-3 rounded-full bg-ink-50 px-3 py-1.5 text-[12px] font-medium text-ink-600">+ invite</span>
            </div>
          </BentoCard>

          {/* Timeline */}
          <BentoCard delay={0.0}>
            <FeatureTitle icon={Clock3} title="Living timeline" description="See your life unfold year by year, milestone by milestone." />
            <ol className="relative mt-8 space-y-3 border-l border-ink-900/10 pl-5">
              {timeline.map((t, i) => (
                <li key={t.year} className="relative flex items-baseline gap-3">
                  <span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${i === timeline.length - 1 ? "bg-brand-500" : "bg-ink-300"}`} />
                  <span className="font-mono text-[12px] text-ink-400">{t.year}</span>
                  <span className="text-[14px] font-medium text-ink-800">{t.label}</span>
                </li>
              ))}
            </ol>
          </BentoCard>

          {/* Then & Now */}
          <BentoCard delay={0.06} flush>
            <div className="relative h-full min-h-[300px]">
              <div className="absolute inset-0 grid grid-cols-2">
                <img src="/legacy_letters.jpg" alt="" className="h-full w-full object-cover grayscale sepia-[.35]" loading="lazy" />
                <img src="/about/build-family.jpg" alt="" className="h-full w-full object-cover" loading="lazy" />
              </div>
              <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white shadow" />
              <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink-900 shadow-lg">
                <Repeat2 size={16} />
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-7 pt-20 text-white">
                <h3 className="text-[22px] font-semibold tracking-[-0.025em]">Then &amp; Now</h3>
                <p className="mt-1 text-[14px] text-white/70">Compare chapters of your life side by side.</p>
              </div>
            </div>
          </BentoCard>

          {/* Insights */}
          <BentoCard delay={0.12}>
            <FeatureTitle icon={BarChart3} title="Life insights" description="Gentle reflections on the people, places and themes that shape your story." />
            <div className="mt-8 flex h-24 items-end gap-2">
              {bars.map((h, i) => (
                <span key={i} className={`flex-1 rounded-t-lg ${i === 5 ? "bg-brand-500" : "bg-ink-100"}`} style={{ height: `${h}%` }} />
              ))}
            </div>
          </BentoCard>

          {/* Time capsules */}
          <BentoCard delay={0.0}>
            <FeatureTitle icon={Hourglass} title="Time capsules" description="Seal a message today. Let it open on a birthday, a wedding, or years from now." />
            <div className="mt-8 flex gap-2">
              {[["12", "yrs"], ["04", "mos"], ["21", "days"]].map(([n, l]) => (
                <div key={l} className="flex-1 rounded-2xl border border-amber/40 bg-amber/10 px-3 py-3 text-center">
                  <p className="font-mono text-[22px] font-semibold text-ink-900">{n}</p>
                  <p className="text-[11px] uppercase tracking-wider text-ink-500">{l}</p>
                </div>
              ))}
            </div>
          </BentoCard>

          {/* Albums & Discover */}
          <BentoCard delay={0.06} className="md:col-span-2 lg:col-span-2">
            <div className="flex h-full flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <FeatureTitle icon={Globe2} title="Albums & Discover" description="Curate albums for every chapter, and find inspiration in stories shared by people around the world." />
              <div className="flex w-full shrink-0 items-center justify-center py-4 lg:w-[50%]">
                {["/explore/discover-kyoto.jpg", "/landing/wedding.jpg", "/explore/card-mountains.jpg"].map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt=""
                    loading="lazy"
                    className={`h-44 w-36 rounded-2xl border-4 border-white object-cover shadow-[0_20px_40px_-16px_rgba(11,14,36,0.45)] transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      i === 0 ? "-rotate-6 translate-y-2 group-hover:-rotate-3" : i === 1 ? "relative z-10 -mx-6 scale-105 group-hover:-translate-y-1" : "rotate-6 translate-y-2 group-hover:rotate-3"
                    }`}
                  />
                ))}
              </div>
            </div>
          </BentoCard>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Privacy                                                             */
/* ------------------------------------------------------------------ */

function PrivacySection() {
  const audiences = [
    { label: "Only me", detail: "Private journal", icon: Lock },
    { label: "Family Space", detail: "People you invite", icon: Users, active: true },
    { label: "Public", detail: "Share with the world", icon: Globe2 },
  ];

  const points = [
    { icon: ShieldCheck, title: "Private by default", description: "Every memory starts private. Nothing is shared unless you decide it should be." },
    { icon: Users, title: "You choose the audience", description: "Keep it to yourself, share with your Family Space, or inspire the world." },
    { icon: KeyRound, title: "Legacy, built in", description: "Name trusted legacy contacts who can request access to your vault when the time comes." },
  ];

  return (
    <section className="relative isolate overflow-hidden bg-ink-950 py-24 text-white sm:py-32">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.35),transparent)] blur-3xl" />
        <div className="absolute inset-0 bg-grid opacity-[0.06] [background-image:linear-gradient(to_right,rgba(255,255,255,0.6)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.6)_1px,transparent_1px)] mask-fade-b" />
      </div>

      <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-16 px-5 sm:px-8 lg:grid-cols-2">
        <div>
          <Reveal>
            <SectionHeading light eyebrow="Privacy & legacy" title="Your stories." accent="Your rules." description="Spoken Odyssey is not a social network. It is a private home for your life — and you decide who is invited in." />
          </Reveal>
          <div className="mt-12 space-y-7">
            {points.map((p, i) => {
              const Icon = p.icon;
              return (
                <Reveal key={p.title} delay={0.08 * i}>
                  <div className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06]">
                      <Icon size={18} className="text-brand-300" />
                    </span>
                    <div>
                      <h3 className="text-[17px] font-semibold tracking-[-0.015em]">{p.title}</h3>
                      <p className="mt-1 max-w-md text-[14.5px] leading-relaxed text-white/60">{p.description}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>

        <Reveal delay={0.15}>
          <div className="relative mx-auto max-w-[460px]">
            <div aria-hidden="true" className="absolute -inset-8 rounded-[48px] bg-[radial-gradient(closest-side,rgba(155,77,255,0.35),transparent)] blur-2xl" />
            <div className="relative rounded-[30px] border border-white/10 bg-white/[0.04] p-3 backdrop-blur-xl">
              <div className="rounded-[24px] bg-white p-6 text-ink-900">
                <div className="flex items-center gap-3">
                  <img src="/landing/birthday.jpg" alt="" className="h-14 w-14 rounded-2xl object-cover" loading="lazy" />
                  <div>
                    <p className="text-[15px] font-semibold">Grandpa&apos;s 80th birthday</p>
                    <p className="text-[12.5px] text-ink-500">Voice memory · 4:32</p>
                  </div>
                </div>
                <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">Who can see this?</p>
                <div className="mt-3 space-y-2">
                  {audiences.map((a) => {
                    const Icon = a.icon;
                    return (
                      <div
                        key={a.label}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
                          a.active ? "border-brand-500/40 bg-brand-50 ring-4 ring-brand-500/10" : "border-ink-900/[0.07]"
                        }`}
                      >
                        <Icon size={17} className={a.active ? "text-brand-500" : "text-ink-400"} />
                        <div className="flex-1">
                          <p className="text-[14px] font-semibold">{a.label}</p>
                          <p className="text-[12px] text-ink-500">{a.detail}</p>
                        </div>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${a.active ? "border-brand-500 bg-brand-500" : "border-ink-200"}`}>
                          {a.active && <Check size={11} strokeWidth={3.5} className="text-white" />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Glasses / hardware                                                  */
/* ------------------------------------------------------------------ */

function GlassesSection() {
  return (
    <section className="relative bg-white px-3 py-24 sm:px-6 sm:py-32">
      <Reveal>
        <div className="relative mx-auto flex min-h-[560px] max-w-[1400px] items-end overflow-hidden rounded-[36px] bg-ink-900">
          <img src="/store.png" alt="Odyssey Glasses resting on a mountain top above the clouds" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/20 to-transparent" />
          <div className="relative z-10 flex w-full flex-col gap-8 p-8 sm:p-12 lg:flex-row lg:items-end lg:justify-between lg:p-16">
            <div className="max-w-xl text-white">
              <p className="eyebrow !text-white/70">Odyssey Glasses</p>
              <h2 className="mt-4 text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[56px]">
                Live the moment.
                <span className="font-display block italic text-white/75">Keep it forever.</span>
              </h2>
              <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/70">
                Capture life hands-free, exactly as you see it — and find every moment waiting in your Odyssey.
              </p>
            </div>
            <Link href="/store" className="group inline-flex h-14 shrink-0 items-center gap-2 self-start rounded-full bg-white px-7 text-[15px] font-semibold text-ink-900 transition hover:-translate-y-0.5 lg:self-auto">
              Visit the store
              <ArrowUpRight size={17} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing CTA                                                         */
/* ------------------------------------------------------------------ */

function ClosingCTA() {
  return (
    <section className="relative isolate overflow-hidden bg-white pb-28 pt-8 sm:pb-36">
      <div className="mx-auto max-w-[1240px] px-5 text-center sm:px-8">
        <Reveal>
          <img src="/brand/odyssey-mark.png" alt="" aria-hidden="true" className="mx-auto h-16 w-16 object-contain" />
          <h2 className="mx-auto mt-8 max-w-4xl text-[48px] font-semibold leading-[0.98] tracking-[-0.045em] text-ink-900 sm:text-[80px]">
            Every life is an
            <span className="font-display italic text-gradient"> Odyssey.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-[17px] leading-relaxed text-ink-500">
            Start capturing yours today. The stories you save now become the gifts your family treasures tomorrow.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className="btn-gradient group h-14 px-8 text-[15px]">
              Start your Odyssey
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/pricing" className="btn-ghost h-14 px-8 text-[15px]">
              See pricing
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export default function FigmaLandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-white text-ink-900">
      <LandingNav tone="dark" />
      <HeroSection />
      <HighlightsStrip />
      <StoryShowcase />
      <StepsSection />
      <FeatureBento />
      <RicherLifeSection />
      <EverydayExtraordinarySlider />
      <PrivacySection />
      <GlassesSection />
      <ClosingCTA />
    </main>
  );
}
