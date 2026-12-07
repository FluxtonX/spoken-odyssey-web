"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Mic,
  Camera,
  Video,
  PenLine,
  ChevronRight,
  ArrowUpRight,
  Settings,
  Plus,
  Award,
  Lock,
  Flag,
  Image as ImageIcon,
  FolderArchive,
  Clock,
  Check,
  Sparkles,
  MessageCircle,
  UserPlus,
  Bell,
} from "lucide-react";

import { useAuth } from "@/context/AuthProvider";
import {
  getDashboardHomeData,
  getAlbumsFromBackend,
  getMemoriesFromBackend,
  getFamilySharedMemories,
  getFamilyCircleDetails,
  getFamilyCircleMembers,
  getFamilyPrompts,
  getFamilySpaceTimeline,
  getNotifications,
  getUserProfileFromBackend,
  normalizeMediaUrl,
} from "@/services/backend";
import { getStoredUserProfile } from "@/data/userProfile";

/* ══════════════════════════════════════════════════════════
   HELPERS FOR MEDIA, TIME & AVATARS
══════════════════════════════════════════════════════════ */
function formatRelativeTime(dateInput) {
  if (!dateInput) return "Recent";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Recent";
  const diffInSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) return `${diffInDays}d ago`;
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) return `${diffInMonths}mo ago`;
  return `${Math.floor(diffInDays / 365)}y ago`;
}

function getMemoryCover(memory) {
  if (!memory) return null;
  const rawUrl =
    memory.coverImageUrl ||
    memory.cover ||
    memory.thumbnailUrl ||
    memory.mediaUrl ||
    memory.imageUrl ||
    memory.image ||
    (Array.isArray(memory.images) && memory.images[0]) ||
    (Array.isArray(memory.mediaList) && (memory.mediaList[0]?.mediaUrl || memory.mediaList[0]?.url)) ||
    (Array.isArray(memory.media) &&
      (typeof memory.media[0] === "string"
        ? memory.media[0]
        : memory.media[0]?.mediaUrl || memory.media[0]?.url));
  return normalizeMediaUrl(rawUrl);
}

function isVoiceMemory(memory) {
  const type = String(memory?.type || memory?.mediaType || "").toLowerCase();
  return (
    type === "voice" ||
    type === "audio" ||
    Boolean(memory?.audioUrl || memory?.audioKey)
  );
}

function isWrittenMemory(memory) {
  const type = String(memory?.type || memory?.mediaType || "").toLowerCase();
  return type === "text" || type === "written";
}

function isMilestoneMemory(memory) {
  const type = String(memory?.type || memory?.mediaType || "").toLowerCase();
  return (
    type === "milestone" ||
    Boolean(memory?.isMilestone) ||
    String(memory?.category || "").toLowerCase() === "milestone" ||
    (Array.isArray(memory?.tags) && memory.tags.some((tag) => String(tag).toLowerCase() === "milestone"))
  );
}

function getMilestoneDisplayDate(memory) {
  const scheduledDate =
    memory?.upcomingAt || memory?.milestoneDate || memory?.eventDate || memory?.scheduledFor;
  if (scheduledDate) return scheduledDate;
  if (memory?.isVaultLocked && memory?.unlockAt) return memory.unlockAt;
  return memory?.occurredAt || memory?.date || memory?.createdAt || memory?.unlockAt || null;
}

function getMemberAvatar(member) {
  if (!member) return null;
  const url =
    member.avatarUrl ||
    member.avatar ||
    member.photoURL ||
    member.profileImage ||
    member.image;
  return normalizeMediaUrl(url);
}

/* ══════════════════════════════════════════════════════════
   PRESENTATION — DASHBOARD BUILDING BLOCKS
══════════════════════════════════════════════════════════ */
const CAPTURE_ACTIONS = [
  { type: "voice", label: "Voice", hint: "Tell a story", icon: Mic, tint: "bg-violet/15 text-[#C9A6FF]" },
  { type: "photo", label: "Photo", hint: "Add pictures", icon: Camera, tint: "bg-cobalt/15 text-[#8FB0FF]" },
  { type: "video", label: "Video", hint: "Share a clip", icon: Video, tint: "bg-rose-400/15 text-rose-300" },
  { type: "text", label: "Write", hint: "Put it in words", icon: PenLine, tint: "bg-amber/15 text-amber" },
];

const STARTER_PROMPTS = [
  { id: "starter-1", question: "What was your favorite memory together this year?", category: "Memories" },
  { id: "starter-2", question: "What advice would you give your younger self?", category: "Wisdom" },
  { id: "starter-3", question: "What family tradition means the most to you?", category: "Heritage" },
];

const WAVEFORM = [28, 46, 34, 62, 84, 58, 40, 72, 92, 66, 44, 56, 78, 96, 64, 42, 58, 82, 70, 48, 36, 60, 76, 52, 38, 54, 68, 44, 30, 50];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function getMemoryKind(memory) {
  if (isVoiceMemory(memory)) return { key: "voice", label: "Voice", icon: Mic };
  if (isMilestoneMemory(memory)) return { key: "milestone", label: "Milestone", icon: Award };
  if (isWrittenMemory(memory)) return { key: "text", label: "Story", icon: PenLine };
  const type = String(memory?.type || memory?.mediaType || "").toLowerCase();
  if (type.includes("video")) return { key: "video", label: "Video", icon: Video };
  return { key: "photo", label: "Photo", icon: Camera };
}

function getMemberName(member, fallback = "Member") {
  return (
    member?.name ||
    member?.displayName ||
    member?.email?.split("@")[0] ||
    fallback
  );
}

function stopEvent(event) {
  event.stopPropagation();
}

function SectionHeader({ title, description, href, linkLabel = "View all", children }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-ink-900">{title}</h2>
        {description && (
          <p className="mt-0.5 truncate text-[13px] text-ink-500">{description}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {href && (
          <Link
            href={href}
            className="group inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium text-ink-500 transition hover:bg-ink-900/[0.04] hover:text-ink-900"
          >
            {linkLabel}
            <ArrowUpRight
              size={13}
              className="transition-transform group-hover:-translate-y-px group-hover:translate-x-px"
            />
          </Link>
        )}
      </div>
    </div>
  );
}

function Avatar({ src, name, size = 32, className = "" }) {
  const initial = String(name || "U").trim().charAt(0).toUpperCase() || "U";
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) };
  return src ? (
    <img
      src={src}
      alt={name || "Member"}
      style={style}
      className={`shrink-0 rounded-full object-cover ring-2 ring-white ${className}`}
    />
  ) : (
    <span
      style={style}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-violet font-semibold text-white ring-2 ring-white ${className}`}
    >
      {initial}
    </span>
  );
}

function MemoryVisual({ item, feature = false }) {
  const isVoice = isVoiceMemory(item);
  const isWritten = isWrittenMemory(item);
  const isMilestone = isMilestoneMemory(item);
  const cover = isVoice || isMilestone ? null : getMemoryCover(item);

  if (cover) {
    return (
      <img
        src={cover}
        alt={item.title || "Memory"}
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
    );
  }

  if (isVoice) {
    const voiceUrl = normalizeMediaUrl(
      item.audioUrl || item.mediaUrl || item.mediaList?.[0]?.mediaUrl || item.mediaList?.[0]?.url
    );
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-ink-900 p-4">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-violet/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="relative flex flex-1 items-center justify-center gap-[3px] px-2">
          {WAVEFORM.slice(0, feature ? 30 : 18).map((height, idx) => (
            <span
              key={idx}
              style={{ height: `${height * (feature ? 0.9 : 0.55)}%` }}
              className="w-[3px] rounded-full bg-white/70 group-hover:bg-white transition-colors"
            />
          ))}
        </div>
        {feature && (
          <div
            className="relative rounded-full bg-white/95 px-2 py-1 shadow-sm"
            onClick={stopEvent}
            onKeyDown={stopEvent}
          >
            <audio
              controls
              preload="none"
              src={voiceUrl || undefined}
              aria-label={`Play voice memory: ${item.title || "Untitled moment"}`}
              className="block h-8 w-full min-w-0"
            />
          </div>
        )}
      </div>
    );
  }

  if (isWritten) {
    const writtenText = String(
      item.description || item.content || item.text || item.transcriptText || ""
    ).trim();
    return (
      <div className="relative flex h-full w-full flex-col bg-[#FBF7F0] p-5 text-left">
        <span className="font-display text-[44px] leading-none text-amber/70">“</span>
        <p
          className={`-mt-3 whitespace-pre-wrap break-words font-display italic text-ink-800 ${
            feature ? "text-[22px] leading-[1.3] line-clamp-5" : "text-[15px] leading-snug line-clamp-4"
          }`}
        >
          {writtenText || item.title || "Written memory"}
        </p>
      </div>
    );
  }

  if (isMilestone) {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFF6E0] via-[#FDEFD3] to-[#F8E1B8] p-4 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.9),transparent_60%)]" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-[0_10px_30px_-10px_rgba(180,83,9,0.45)]">
          <Award size={26} strokeWidth={1.7} aria-hidden="true" />
        </span>
        <span className="relative mt-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-amber-800/80">
          Life milestone
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-brand-50 to-[#EEF0FF] text-brand-500">
      <ImageIcon size={24} strokeWidth={1.6} className="opacity-70" />
    </div>
  );
}

function getCardActivation(onActivate) {
  return {
    role: "button",
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onActivate();
      }
    },
  };
}

function FeaturedMemory({ item, onOpen }) {
  const kind = getMemoryKind(item);
  const KindIcon = kind.icon;
  const activation = getCardActivation(() => onOpen(item));
  const duration = isVoiceMemory(item) ? null : item.duration || item.mediaDuration || null;
  const author = item.author?.displayName || item.author?.name || item.user?.displayName || item.user?.name || item.authorName;

  return (
    <article
      {...activation}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white shadow-[var(--shadow-xs)] outline-none transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] focus-visible:ring-2 focus-visible:ring-brand-500/40"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-ink-100 md:aspect-auto md:min-h-[260px] md:flex-1">
        <div className="absolute inset-0">
          <MemoryVisual item={item} feature />
        </div>
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11.5px] font-medium text-ink-800 shadow-sm backdrop-blur">
          <KindIcon size={12} strokeWidth={2} /> {kind.label}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-ink-950/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
          Latest
        </span>
        {duration && (
          <span className="absolute bottom-3 right-3 rounded-md bg-ink-950/65 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur">
            {duration}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-4 p-5">
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-ink-900 transition-colors group-hover:text-brand-500">
            {item.title || "Untitled moment"}
          </h3>
          <p className="mt-1 truncate text-[13px] text-ink-500">
            {author ? `${author} · ` : ""}
            {formatRelativeTime(item.occurredAt || item.createdAt)}
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink-900/10 text-ink-500 transition group-hover:border-brand-500 group-hover:bg-brand-500 group-hover:text-white">
          <ArrowUpRight size={16} />
        </span>
      </div>
    </article>
  );
}

function MemoryRow({ item, onOpen }) {
  const kind = getMemoryKind(item);
  const KindIcon = kind.icon;
  const activation = getCardActivation(() => onOpen(item));
  const cover = isVoiceMemory(item) || isMilestoneMemory(item) ? null : getMemoryCover(item);
  const tileTone = {
    voice: "bg-ink-900 text-white",
    milestone: "bg-[#FDEFD3] text-amber-700",
    text: "bg-[#FBF7F0] text-amber-700",
    video: "bg-rose-50 text-rose-500",
    photo: "bg-brand-50 text-brand-500",
  }[kind.key];

  return (
    <div
      {...activation}
      className="group flex cursor-pointer items-center gap-3.5 rounded-2xl p-2 outline-none transition hover:bg-ink-900/[0.03] focus-visible:ring-2 focus-visible:ring-brand-500/40"
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-100">
        {cover ? (
          <img
            src={cover}
            alt={item.title || "Memory"}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className={`flex h-full w-full items-center justify-center ${tileTone}`}>
            <KindIcon size={20} strokeWidth={1.8} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink-900 transition-colors group-hover:text-brand-500">
          {item.title || "Untitled moment"}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-500">
          <KindIcon size={12} strokeWidth={2} className="text-ink-400" />
          {kind.label}
          <span className="text-ink-300">·</span>
          {formatRelativeTime(item.occurredAt || item.createdAt)}
        </p>
      </div>
      <ChevronRight size={16} className="shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" />
    </div>
  );
}

function SkeletonBlock({ className = "" }) {
  return <div className={`skeleton rounded-xl ${className}`} />;
}

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, loading, profile, firebaseUser, getToken } = useAuth();

  const [userProfile, setUserProfile] = useState(null);
  const [familyCircle, setFamilyCircle] = useState(null);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [memoriesList, setMemoriesList] = useState([]);
  const [albumsList, setAlbumsList] = useState([]);
  const [qaQuestions, setQaQuestions] = useState([]);
  const [timelineMilestones, setTimelineMilestones] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [stats, setStats] = useState({
    totalMemories: 0,
    momentsThisMonth: 0,
    albumsCount: 0,
    albumsThisMonth: 0,
    qaCount: 0,
    qaThisMonth: 0,
    milestonesCount: 0,
    daysTogether: "1",
  });

  // 0ms Instant Boot from LocalStorage SWR Snapshot
  useEffect(() => {
    try {
      const cachedRaw = localStorage.getItem("so_dashboard_home_cache");
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && typeof cached === "object") {
          if (cached.stats) setStats(cached.stats);
          if (cached.familySpace) setFamilyCircle(cached.familySpace);
          if (Array.isArray(cached.familySpace?.members) && cached.familySpace.members.length > 0) {
            setFamilyMembers(cached.familySpace.members);
          }
          if (Array.isArray(cached.recentMoments)) setMemoriesList(cached.recentMoments);
          if (Array.isArray(cached.familyPrompts)) setQaQuestions(cached.familyPrompts);
          if (Array.isArray(cached.timelineMilestones)) setTimelineMilestones(cached.timelineMilestones);
          if (Array.isArray(cached.recentActivities)) setRecentActivities(cached.recentActivities);
          setIsLoadingData(false);
        }
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    function loadProfile() {
      setUserProfile(getStoredUserProfile());
    }
    loadProfile();
    window.addEventListener("profileUpdated", loadProfile);

    const loadHomeData = async () => {
      if (!isAuthenticated || !firebaseUser) return;

      try {
        const token = await getToken();
        if (!token) return;

        // 1. High-Performance Primary Route: Single consolidated backend query (~5KB payload)
        try {
          const dashboardData = await getDashboardHomeData(token);
          if (dashboardData && dashboardData.stats) {
            setStats(dashboardData.stats);
            if (dashboardData.familySpace) {
              setFamilyCircle(dashboardData.familySpace);
              if (
                Array.isArray(dashboardData.familySpace.members) &&
                dashboardData.familySpace.members.length > 0
              ) {
                setFamilyMembers(dashboardData.familySpace.members);
              }
            }
            if (Array.isArray(dashboardData.recentMoments)) {
              setMemoriesList(dashboardData.recentMoments);
            }
            if (Array.isArray(dashboardData.familyPrompts)) {
              setQaQuestions(dashboardData.familyPrompts);
            }
            if (Array.isArray(dashboardData.timelineMilestones)) {
              const recentMilestones = (dashboardData.recentMoments || [])
                .filter(isMilestoneMemory)
                .map((memory) => {
                  const date = getMilestoneDisplayDate(memory);
                  const parsedDate = date ? new Date(date) : null;
                  return {
                    id: memory._id || memory.id,
                    year: parsedDate && !Number.isNaN(parsedDate.getTime())
                      ? String(parsedDate.getFullYear())
                      : "Milestone",
                    isUpcoming: parsedDate && parsedDate.getTime() > Date.now(),
                    label: memory.title || "Family milestone",
                    image: getMemoryCover(memory),
                    raw: memory,
                  };
                });
              const combinedMilestones = [
                ...recentMilestones,
                ...dashboardData.timelineMilestones,
              ];
              setTimelineMilestones(
                combinedMilestones.filter(
                  (milestone, index, list) =>
                    list.findIndex((candidate) => candidate.id === milestone.id) === index
                )
              );
            }
            if (Array.isArray(dashboardData.recentActivities)) {
              setRecentActivities(dashboardData.recentActivities);
            }

            // Persist fresh snapshot for instant 0ms render on future visits
            try {
              localStorage.setItem(
                "so_dashboard_home_cache",
                JSON.stringify(dashboardData)
              );
            } catch (_) {}

            setIsLoadingData(false);
            return; // Complete! 1 single network roundtrip
          }
        } catch (dashErr) {
          console.warn(
            "Consolidated dashboard API unavailable, running multi-query fallback:",
            dashErr?.message
          );
        }

        // 2. Resilient Multi-Database Fallback Pipeline (if consolidated API is unreachable)
        const [
          circleRes,
          membersRes,
          memoriesRes,
          sharedMemoriesRes,
          albumsRes,
          notifsRes,
        ] = await Promise.allSettled([
          getFamilyCircleDetails(token),
          getFamilyCircleMembers(token),
          getMemoriesFromBackend(token),
          getFamilySharedMemories(token),
          getAlbumsFromBackend(token),
          getNotifications(token, { limit: 8 }),
        ]);

        const circle = circleRes.status === "fulfilled" ? circleRes.value : null;

        // Extract Members
        let members =
          membersRes.status === "fulfilled" && Array.isArray(membersRes.value)
            ? membersRes.value
            : [];

        // If no members in family space yet, fallback to current logged-in user
        if (members.length === 0 && firebaseUser) {
          members = [
            {
              id: firebaseUser.uid || "me",
              name:
                firebaseUser.displayName ||
                profile?.displayName ||
                userProfile?.name ||
                "You",
              avatarUrl: firebaseUser.photoURL || profile?.avatarUrl || null,
              role: "Owner",
            },
          ];
        }

        // Extract & Merge Memories
        let allMemories = [];
        if (memoriesRes.status === "fulfilled" && Array.isArray(memoriesRes.value)) {
          allMemories = [...memoriesRes.value];
        }
        if (
          sharedMemoriesRes.status === "fulfilled" &&
          Array.isArray(sharedMemoriesRes.value)
        ) {
          sharedMemoriesRes.value.forEach((sm) => {
            const smId = sm._id || sm.id;
            if (!allMemories.some((m) => (m._id || m.id) === smId)) {
              allMemories.push(sm);
            }
          });
        }
        // Sort descending by date
        allMemories.sort(
          (a, b) =>
            new Date(b.occurredAt || b.createdAt || 0) -
            new Date(a.occurredAt || a.createdAt || 0)
        );

        // Extract Albums
        const albums =
          albumsRes.status === "fulfilled" && Array.isArray(albumsRes.value)
            ? albumsRes.value
            : [];

        // Extract Notifications
        const notifs =
          notifsRes.status === "fulfilled" && Array.isArray(notifsRes.value)
            ? notifsRes.value
            : [];

        // 2. Fetch Family Prompts & Timeline if Circle Exists
        const familyCircleId =
          circle?._id || circle?.id || members[0]?.familyCircleId;

        let prompts = [];
        let timelineData = [];

        if (familyCircleId) {
          const [promptsRes, timelineRes] = await Promise.allSettled([
            getFamilyPrompts(token, familyCircleId),
            getFamilySpaceTimeline(token, familyCircleId, { limit: 12 }),
          ]);

          if (promptsRes.status === "fulfilled" && Array.isArray(promptsRes.value)) {
            prompts = promptsRes.value;
          }
          if (timelineRes.status === "fulfilled" && timelineRes.value) {
            timelineData = Array.isArray(timelineRes.value)
              ? timelineRes.value
              : timelineRes.value.items || timelineRes.value.milestones || [];
          }
        }

        // 3. Extract Timeline Milestones
        let milestones = [];
        const timelineEntries = timelineData.map((entry) => entry.memory || entry);
        const milestoneEntries = allMemories.filter(isMilestoneMemory);
        const timelineCandidates = [...timelineEntries, ...milestoneEntries];
        milestones = timelineCandidates
          .filter((item, index, list) => {
            const id = item._id || item.id;
            return id && list.findIndex((candidate) => (candidate._id || candidate.id) === id) === index;
          })
          .map((item) => {
            const dateStr = getMilestoneDisplayDate(item);
            const date = dateStr ? new Date(dateStr) : null;
            const yearVal = item.year || (date && !Number.isNaN(date.getTime()) ? date.getFullYear() : "Milestone");
            return {
              id: item._id || item.id,
              year: String(yearVal),
              isUpcoming: date && !Number.isNaN(date.getTime()) && date.getTime() > Date.now(),
              label: item.title || item.label || "Family milestone",
              image:
                getMemoryCover(item) ||
                "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=300&q=80",
              raw: item,
            };
          });

        // Helper to resolve real user profile for any author or actor ID
        const resolveRealProfile = async (targetId) => {
          if (!targetId) return null;
          if (targetId === firebaseUser.uid) {
            return {
              name:
                profile?.displayName ||
                userProfile?.name ||
                firebaseUser.displayName ||
                "You",
              avatar: normalizeMediaUrl(
                profile?.avatarUrl ||
                profile?.avatar ||
                profile?.photoURL ||
                profile?.profileImage ||
                firebaseUser.photoURL ||
                userProfile?.avatar
              ),
            };
          }

          // Check in family members first
          const member = members.find(
            (m) =>
              m.id === targetId ||
              m._id === targetId ||
              m.userId === targetId ||
              m.firebaseUid === targetId ||
              m.email === targetId
          );
          if (member) {
            return {
              name:
                member.name ||
                member.displayName ||
                member.email?.split("@")[0] ||
                "Family member",
              avatar: normalizeMediaUrl(
                member.avatarUrl ||
                member.avatar ||
                member.photoURL ||
                member.profileImage
              ),
            };
          }

          // If not in local family members, fetch real user profile directly from backend API
          try {
            const fetched = await getUserProfileFromBackend(token, targetId);
            if (fetched) {
              return {
                name:
                  fetched.displayName ||
                  fetched.name ||
                  fetched.email?.split("@")[0] ||
                  "Family member",
                avatar: normalizeMediaUrl(
                  fetched.avatarUrl ||
                  fetched.avatar ||
                  fetched.photoURL ||
                  fetched.profileImage
                ),
              };
            }
          } catch (_) {}

          return null;
        };

        // 4. Extract Activities Feed (From Notifications or Real Latest Memories)
        let rawActivities = [];
        if (notifs.length > 0) {
          rawActivities = notifs.slice(0, 6).map((notif) => {
            const actorId =
              notif.metadata?.actorId ||
              notif.metadata?.senderId ||
              notif.metadata?.userId ||
              notif.actorId ||
              notif.senderId ||
              notif.actor?.id ||
              notif.actor?._id;

            return {
              id: notif._id || notif.id,
              userId: actorId,
              fallbackUser:
                notif.actor?.displayName ||
                notif.sender?.name ||
                notif.actorName ||
                notif.metadata?.actorName ||
                "Family member",
              fallbackAvatar: getMemberAvatar(notif.actor || notif.sender),
              action: notif.action || notif.message || "updated the archive",
              title: notif.title || notif.targetTitle || "Family update",
              timeAgo: formatRelativeTime(notif.createdAt),
              thumb: normalizeMediaUrl(
                notif.mediaUrl || notif.thumbnailUrl || notif.metadata?.thumbnailUrl
              ),
              memory: notif.memory || notif.memoryId,
            };
          });
        } else if (allMemories.length > 0) {
          // Derive from live memory feed
          rawActivities = allMemories.slice(0, 5).map((m) => {
            const authorId = m.ownerId || m.userId || m.authorId || m.user;
            const isMe = authorId === firebaseUser.uid;

            return {
              id: m._id || m.id,
              userId: authorId,
              fallbackUser: isMe
                ? "You"
                : m.author?.displayName || m.creatorName || "Family member",
              fallbackAvatar: isMe
                ? normalizeMediaUrl(
                    profile?.avatarUrl || profile?.avatar || firebaseUser.photoURL
                  )
                : getMemberAvatar(m.author),
              action:
                m.type === "video"
                  ? "added a new video"
                  : m.type === "voice" || m.audioUrl
                  ? "recorded a voice story"
                  : "shared a moment",
              title: m.title || "Untitled moment",
              timeAgo: formatRelativeTime(m.occurredAt || m.createdAt),
              thumb: getMemoryCover(m),
              memory: m,
            };
          });
        }

        // Resolve real user profiles in parallel
        const activities = await Promise.all(
          rawActivities.map(async (act) => {
            const realProf = act.userId ? await resolveRealProfile(act.userId) : null;
            return {
              ...act,
              user: realProf?.name || act.fallbackUser,
              avatar: realProf?.avatar || act.fallbackAvatar || null,
            };
          })
        );

        // 5. Dynamic Stats Calculations
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const memoriesThisMonth = allMemories.filter(
          (m) => new Date(m.createdAt || m.occurredAt || 0) >= startOfMonth
        ).length;
        const albumsThisMonth = albums.filter(
          (a) => new Date(a.createdAt || 0) >= startOfMonth
        ).length;

        // Days Together
        const baseDate =
          circle?.createdAt ||
          members[0]?.joinedAt ||
          firebaseUser?.metadata?.creationTime ||
          userProfile?.createdAt ||
          new Date(Date.now() - 86400000 * 30);
        const daysDiff = Math.max(
          1,
          Math.floor((Date.now() - new Date(baseDate).getTime()) / (1000 * 60 * 60 * 24))
        );

        // 6. Set State
        setFamilyCircle(circle);
        setFamilyMembers(members);
        setMemoriesList(allMemories);
        setAlbumsList(albums);
        setQaQuestions(prompts);
        setTimelineMilestones(milestones);
        setRecentActivities(activities);

        setStats({
          totalMemories: allMemories.length,
          momentsThisMonth: memoriesThisMonth,
          albumsCount: albums.length,
          albumsThisMonth: albumsThisMonth,
          qaCount: prompts.length,
          qaThisMonth: prompts.filter((p) => new Date(p.createdAt || 0) >= startOfMonth).length,
          milestonesCount: milestones.length,
          daysTogether: daysDiff.toLocaleString(),
        });
      } catch (error) {
        console.warn("Failed to load home data from backend:", error);
      } finally {
        setIsLoadingData(false);
      }
    };

    loadHomeData();
    window.addEventListener("memoryPublished", loadHomeData);
    return () => {
      window.removeEventListener("profileUpdated", loadProfile);
      window.removeEventListener("memoryPublished", loadHomeData);
    };
  }, [isAuthenticated, firebaseUser]);

  const handleOpenPublish = (type = "all") => {
    window.dispatchEvent(
      new CustomEvent("openPublishModal", { detail: { initialType: type } })
    );
  };

  const handleOpenMemory = (memory) => {
    if (!memory) return;
    window.dispatchEvent(
      new CustomEvent("openMemoryView", {
        detail: {
          ...memory,
          date: formatRelativeTime(memory.occurredAt || memory.createdAt),
        },
      })
    );
  };

  const familyName =
    familyCircle?.name ||
    profile?.familyName ||
    userProfile?.familyName ||
    (firebaseUser?.displayName
      ? `${firebaseUser.displayName.split(" ")[0]}'s Family`
      : "Our Family");

  const latestTimelineMilestones = useMemo(
    () =>
      [...timelineMilestones]
        .sort((a, b) => {
          const getTime = (milestone) => {
            const raw = milestone.raw?.memory || milestone.raw || milestone;
            const value = getMilestoneDisplayDate(raw) || milestone.year;
            const timestamp = new Date(value).getTime();
            return Number.isFinite(timestamp) ? timestamp : 0;
          };
          return getTime(b) - getTime(a);
        })
        .slice(0, 5),
    [timelineMilestones]
  );

  if (loading || !isAuthenticated) return null;

  const firstName =
    String(profile?.displayName || firebaseUser?.displayName || profile?.name || "")
      .trim()
      .split(" ")[0] || "";
  const memberCount = familyMembers.length;
  const featuredMemory = memoriesList[0] || null;
  const moreMemories = memoriesList.slice(1, 5);
  const showMemorySkeleton = isLoadingData && memoriesList.length === 0;
  const pendingPrompt =
    qaQuestions.find((qa) => {
      const answered = Array.isArray(qa.responses) ? qa.responses.length : qa.responseCount || 0;
      return answered < (memberCount || 1);
    }) || null;
  const todaysPrompt = pendingPrompt || STARTER_PROMPTS[0];
  const promptList = qaQuestions.length > 0 ? qaQuestions.slice(0, 3) : STARTER_PROMPTS;

  const kpis = [
    { label: "Memories", value: stats.totalMemories, delta: stats.momentsThisMonth, href: "/memories", icon: FolderArchive },
    { label: "Albums", value: stats.albumsCount, delta: stats.albumsThisMonth, href: "/albums", icon: ImageIcon },
    { label: "Family Q&A", value: stats.qaCount, delta: stats.qaThisMonth, href: "/discover", icon: MessageCircle },
    { label: "Milestones", value: stats.milestonesCount, delta: null, href: "/timeline", icon: Flag },
  ];

  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <div className="w-full pb-16 pt-1">
      {/* ── 1. GREETING ───────────────────────────────────────── */}
      <motion.header
        {...reveal(0)}
        className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-ink-500">{formatToday()}</p>
          <h1 className="mt-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink-900 sm:text-[38px]">
            {getGreeting()}
            {firstName ? (
              <>
                ,{" "}
                <span className="font-display italic text-gradient">{firstName}</span>
              </>
            ) : null}
          </h1>
          <p className="mt-2 text-[14.5px] text-ink-500">
            Here’s what’s new in{" "}
            <span className="font-medium text-ink-800">{familyName}</span>.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/family" className="btn-ghost h-11 px-4 text-[13.5px]">
            <UserPlus size={15} /> Invite family
          </Link>
          <button
            type="button"
            onClick={() => handleOpenPublish("all")}
            className="btn-primary h-11 px-5 text-[13.5px]"
          >
            <Plus size={16} /> New memory
          </button>
        </div>
      </motion.header>

      {/* ── 2. CAPTURE + FAMILY SPACE ─────────────────────────── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <motion.section
          {...reveal(0.05)}
          className="relative overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white shadow-[var(--shadow-lg)] sm:p-8 lg:col-span-8"
        >
          <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-violet/30 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-40 left-10 h-80 w-96 rounded-full bg-brand-500/35 blur-[100px]" />
          <div className="pointer-events-none absolute inset-0 bg-noise opacity-[0.25]" />

          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11.5px] font-medium text-white/80">
                <Sparkles size={12} className="text-amber" /> Today’s prompt
              </span>
              <Link
                href="/discover"
                className="text-[12.5px] font-medium text-white/60 transition hover:text-white"
              >
                More prompts
              </Link>
            </div>

            <div className="flex flex-1 flex-col justify-center py-2 lg:py-6">
            <p className="mt-5 max-w-[640px] font-display text-[28px] leading-[1.12] tracking-[-0.01em] text-white sm:text-[38px] lg:text-[44px]">
              “{todaysPrompt.question}”
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleOpenPublish("voice")}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[13.5px] font-semibold text-ink-900 shadow-sm transition hover:bg-white/90 active:scale-[0.98]"
              >
                <Mic size={16} /> Answer with your voice
              </button>
              <span className="text-[12.5px] text-white/50">Takes about a minute</span>
            </div>
            </div>

            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="mb-3 text-[11.5px] font-medium uppercase tracking-[0.14em] text-white/45">
                Or capture something new
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {CAPTURE_ACTIONS.map((action) => {
                  const ActionIcon = action.icon;
                  return (
                    <button
                      key={action.type}
                      type="button"
                      onClick={() => handleOpenPublish(action.type)}
                      className="group flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3 text-left transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08]"
                    >
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${action.tint}`}>
                        <ActionIcon size={18} strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-white">{action.label}</span>
                        <span className="block truncate text-[11.5px] text-white/50">{action.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.section>

        <motion.section
          {...reveal(0.1)}
          className="surface-card flex flex-col p-6 lg:col-span-4"
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">Family space</span>
            <Link
              href="/family"
              aria-label="Manage family space"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-400 transition hover:bg-ink-900/[0.04] hover:text-ink-900"
            >
              <Settings size={16} />
            </Link>
          </div>

          <h2 className="mt-3 truncate font-display text-[30px] leading-tight text-ink-900">
            {familyName}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-500">
            <Lock size={12} />
            {memberCount} {memberCount === 1 ? "member" : "members"} · Private
          </p>

          <ul className="mt-5 space-y-1">
            {familyMembers.slice(0, 3).map((member, idx) => {
              const name = getMemberName(member);
              const role = member.relationship || member.role || "Member";
              return (
                <li key={member.id || member._id || idx} className="flex items-center gap-3 py-1.5">
                  <Avatar src={getMemberAvatar(member)} name={name} size={34} className="ring-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink-900">{name}</span>
                    <span className="block truncate text-[12px] capitalize text-ink-500">{role}</span>
                  </span>
                </li>
              );
            })}
            {memberCount > 3 && (
              <li className="py-1 text-[12.5px] text-ink-500">
                +{memberCount - 3} more {memberCount - 3 === 1 ? "member" : "members"}
              </li>
            )}
            <li>
              <Link
                href="/family"
                className="group flex items-center gap-3 rounded-xl py-1.5 text-[13.5px] font-medium text-ink-500 transition hover:text-brand-500"
              >
                <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-dashed border-ink-300 transition group-hover:border-brand-500">
                  <Plus size={15} />
                </span>
                Invite a family member
              </Link>
            </li>
          </ul>

          <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
            <div className="rounded-2xl bg-ink-900/[0.03] p-3.5">
              <p className="text-[24px] font-semibold tabular-nums tracking-[-0.03em] text-ink-900">
                {stats.daysTogether}
              </p>
              <p className="text-[12px] text-ink-500">Days together</p>
            </div>
            <div className="rounded-2xl bg-ink-900/[0.03] p-3.5">
              <p className="text-[24px] font-semibold tabular-nums tracking-[-0.03em] text-ink-900">
                {stats.momentsThisMonth}
              </p>
              <p className="text-[12px] text-ink-500">New this month</p>
            </div>
          </div>
        </motion.section>
      </div>

      {/* ── 3. KPI STRIP ──────────────────────────────────────── */}
      <motion.section
        {...reveal(0.15)}
        className="surface-card mt-5 grid grid-cols-2 overflow-hidden md:grid-cols-4"
      >
        {kpis.map((kpi, idx) => {
          const KpiIcon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className={`group flex items-center gap-3.5 p-5 transition hover:bg-ink-900/[0.02] ${
                idx % 2 === 1 ? "border-l border-ink-900/[0.06]" : ""
              } ${idx > 1 ? "border-t border-ink-900/[0.06] md:border-t-0" : ""} ${
                idx === 2 ? "md:border-l" : ""
              }`}
            >
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 sm:flex">
                <KpiIcon size={19} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] text-ink-500">{kpi.label}</span>
                <span className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-[26px] font-semibold leading-none tabular-nums tracking-[-0.035em] text-ink-900">
                    {kpi.value}
                  </span>
                  {kpi.delta ? (
                    <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-600">
                      +{kpi.delta}
                    </span>
                  ) : null}
                </span>
              </span>
              <ChevronRight size={16} className="hidden shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600 lg:block" />
            </Link>
          );
        })}
      </motion.section>

      {/* ── 4. MAIN GRID ──────────────────────────────────────── */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT */}
        <div className="space-y-5 lg:col-span-8">
          {/* Recent memories */}
          <motion.section {...reveal(0.2)} className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="Recent memories"
              description="The latest moments shared in your family space"
              href="/memories"
            />

            {showMemorySkeleton ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                <SkeletonBlock className="aspect-[16/10] md:col-span-7" />
                <div className="space-y-3 md:col-span-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3.5 p-2">
                      <SkeletonBlock className="h-16 w-16" />
                      <div className="flex-1 space-y-2">
                        <SkeletonBlock className="h-3.5 w-3/4" />
                        <SkeletonBlock className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : featuredMemory ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-7">
                  <FeaturedMemory item={featuredMemory} onOpen={handleOpenMemory} />
                </div>
                <div className="flex flex-col md:col-span-5">
                  {moreMemories.length > 0 ? (
                    <div className="space-y-1">
                      {moreMemories.map((item) => (
                        <MemoryRow key={item._id || item.id} item={item} onOpen={handleOpenMemory} />
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 p-6 text-center">
                      <p className="text-[13px] text-ink-500">More moments will appear here.</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenPublish("all")}
                    className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-200 py-3 text-[13px] font-medium text-ink-500 transition hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-500"
                  >
                    <Plus size={15} /> Add a memory
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-200 bg-ink-50/40 px-6 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
                  <Sparkles size={24} strokeWidth={1.7} />
                </span>
                <h3 className="mt-4 text-[16px] font-semibold text-ink-900">Your story starts here</h3>
                <p className="mt-1 max-w-sm text-[13.5px] text-ink-500">
                  Capture a voice note, photo, video or a few written lines — every memory makes your family archive richer.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenPublish("all")}
                  className="btn-primary mt-5 h-10 px-5 text-[13px]"
                >
                  <Plus size={15} /> Capture your first memory
                </button>
              </div>
            )}
          </motion.section>

          {/* Family Q&A */}
          <motion.section {...reveal(0.25)} className="surface-card p-5 sm:p-6">
            <SectionHeader
              title="Family Q&A"
              description="Questions that turn into stories — one answer at a time"
              href="/discover"
              linkLabel="All questions"
            />

            <ul className="divide-y divide-ink-900/[0.06]">
              {promptList.map((qa, idx) => {
                const isStarter = String(qa.id || "").startsWith("starter-");
                const responsesCount = Array.isArray(qa.responses)
                  ? qa.responses.length
                  : qa.responseCount || 0;
                const total = memberCount || 1;
                const isCompleted = !isStarter && responsesCount >= total;
                const progress = Math.min(100, Math.round((responsesCount / total) * 100));
                const authorName =
                  qa.creator?.displayName || qa.creator?.name || qa.authorName || "Family prompt";
                const responderAvatars = (qa.responses || [])
                  .map((r) => ({
                    src: getMemberAvatar(r.user || r.author),
                    name: getMemberName(r.user || r.author, "Family"),
                  }))
                  .slice(0, 3);

                return (
                  <li
                    key={qa._id || qa.id || idx}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      {isStarter ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-500">
                          Q{idx + 1}
                        </span>
                      ) : qa.creator ? (
                        <Avatar src={getMemberAvatar(qa.creator)} name={authorName} size={36} className="ring-0" />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                          <MessageCircle size={16} strokeWidth={1.9} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-medium leading-snug text-ink-900">
                          {qa.question}
                        </p>
                        {isStarter ? (
                          <p className="mt-1.5 text-[12px] text-ink-500">
                            Suggested · {qa.category}
                          </p>
                        ) : (
                          <div className="mt-2 flex items-center gap-3">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-ink-900/[0.06]">
                              <div
                                className={`h-full rounded-full ${isCompleted ? "bg-emerald-500" : "bg-brand-500"}`}
                                style={{ width: `${Math.max(progress, 4)}%` }}
                              />
                            </div>
                            <span className="text-[12px] tabular-nums text-ink-500">
                              {responsesCount}/{total} answered
                            </span>
                            {responderAvatars.length > 0 && (
                              <span className="flex -space-x-1.5">
                                {responderAvatars.map((responder, rIdx) => (
                                  <Avatar key={rIdx} src={responder.src} name={responder.name} size={20} />
                                ))}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    {isCompleted ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-emerald-50 px-3 py-1.5 text-[12.5px] font-medium text-emerald-700 sm:self-center">
                        <Check size={13} strokeWidth={2.5} /> Everyone answered
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenPublish("voice")}
                        className="btn-ghost h-9 shrink-0 self-start px-4 text-[12.5px] sm:self-center"
                      >
                        <Mic size={13} /> Answer
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </motion.section>
        </div>

        {/* RIGHT */}
        <div className="space-y-5 lg:col-span-4">
          {/* Timeline */}
          <motion.section {...reveal(0.3)} className="surface-card p-5 sm:p-6">
            <SectionHeader title="Life timeline" href="/timeline" linkLabel="Open" />

            {latestTimelineMilestones.length > 0 ? (
              <ol className="relative">
                <span className="absolute bottom-4 left-[27px] top-4 w-px bg-gradient-to-b from-brand-200 via-ink-200 to-transparent" />
                {latestTimelineMilestones.map((mile) => (
                  <li key={mile.id || mile.year}>
                    <button
                      type="button"
                      onClick={() => mile.raw && handleOpenMemory(mile.raw)}
                      className={`group relative flex w-full items-center gap-3.5 rounded-2xl p-2 text-left transition ${
                        mile.raw ? "hover:bg-ink-900/[0.03]" : "cursor-default"
                      }`}
                    >
                      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-ink-100 ring-4 ring-white">
                        {mile.image ? (
                          <img src={mile.image} alt={mile.label} className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-[#FDEFD3] text-amber-700">
                            <Award size={16} />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium text-ink-900 transition-colors group-hover:text-brand-500">
                          {mile.label}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-500">
                          <span className="tabular-nums">{mile.year}</span>
                          {mile.isUpcoming && (
                            <span className="rounded-full bg-amber/15 px-1.5 py-px text-[10.5px] font-semibold text-amber-700">
                              Upcoming
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-2xl bg-ink-900/[0.03] p-4 text-[13px] leading-relaxed text-ink-500">
                Mark the big moments — first homes, new arrivals, graduations — to build your family’s story line.
              </p>
            )}

            <button
              type="button"
              onClick={() => handleOpenPublish("milestone")}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-200 py-2.5 text-[13px] font-medium text-ink-500 transition hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-500"
            >
              <Flag size={14} /> Add milestone
            </button>
          </motion.section>

          {/* Activity */}
          <motion.section {...reveal(0.35)} className="surface-card p-5 sm:p-6">
            <SectionHeader title="Recent activity" href="/notifications" />

            {recentActivities.length > 0 ? (
              <ul className="space-y-1">
                {recentActivities.slice(0, 6).map((act, idx) => {
                  const actor = act.user || act.actor?.name || act.actor?.displayName || "Someone";
                  const action = act.action || act.message || "shared a memory";
                  const avatar = act.avatar || getMemberAvatar(act.actor);
                  const timeAgo = act.timeAgo || formatRelativeTime(act.createdAt);
                  return (
                    <li key={act.id || idx}>
                      <button
                        type="button"
                        onClick={() => act.memory && handleOpenMemory(act.memory)}
                        className={`flex w-full items-start gap-3 rounded-2xl p-2 text-left transition ${
                          act.memory ? "hover:bg-ink-900/[0.03]" : "cursor-default"
                        }`}
                      >
                        <Avatar src={avatar} name={actor} size={34} className="ring-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] leading-snug text-ink-600">
                            <span className="font-semibold text-ink-900">{actor}</span>{" "}
                            {action}
                            {act.title ? (
                              <>
                                {" "}
                                <span className="font-medium text-ink-900">“{act.title}”</span>
                              </>
                            ) : null}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-ink-400">
                            <Clock size={11} /> {timeAgo}
                          </span>
                        </span>
                        {act.thumb && (
                          <img
                            src={act.thumb}
                            alt={act.title || "Thumbnail"}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center rounded-2xl bg-ink-900/[0.03] px-4 py-8 text-center">
                <Bell size={18} className="text-ink-400" />
                <p className="mt-2 text-[13px] font-medium text-ink-700">All quiet for now</p>
                <p className="mt-0.5 text-[12.5px] text-ink-500">
                  New memories and answers from your family will show up here.
                </p>
              </div>
            )}
          </motion.section>

          {/* Albums (available when the full data set is loaded) */}
          {albumsList.length > 0 && (
            <motion.section {...reveal(0.4)} className="surface-card p-5 sm:p-6">
              <SectionHeader title="Albums" href="/albums" />
              <div className="grid grid-cols-2 gap-3">
                {albumsList.slice(0, 4).map((album, idx) => {
                  const albumId = album._id || album.id;
                  const albumCover = getMemoryCover(album) || getMemoryCover(album.memories?.[0]);
                  return (
                    <Link
                      key={albumId || idx}
                      href={albumId ? `/albums/${albumId}` : "/albums"}
                      className="group block"
                    >
                      <span className="block aspect-square overflow-hidden rounded-2xl bg-ink-100">
                        {albumCover ? (
                          <img
                            src={albumCover}
                            alt={album.title || album.name || "Album"}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-ink-400">
                            <FolderArchive size={20} />
                          </span>
                        )}
                      </span>
                      <span className="mt-2 block truncate text-[13px] font-medium text-ink-900">
                        {album.title || album.name || "Untitled album"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </motion.section>
          )}
        </div>
      </div>

      {/* ── 5. FOOTNOTE ───────────────────────────────────────── */}
      <p className="mt-10 flex items-center justify-center gap-2 text-[12.5px] text-ink-400">
        <Lock size={12} /> Your family space is private, encrypted and always yours.
      </p>
    </div>
  );
}
