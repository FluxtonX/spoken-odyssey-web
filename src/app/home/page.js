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
  ChevronLeft,
  Settings,
  Plus,
  Award,
  Lock,
  Flag,
  Users,
  Image as ImageIcon,
  FolderArchive,
  HelpCircle,
  Clock,
  Play,
  Check,
  Sparkles,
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

  return (
    <div className="w-full space-y-5 pb-16">

      {/* ════════════════════════════════════════════════════════
          1. HERO BANNER WITH CLEAN EARTH ARTWORK & LIVE FAMILY SPACE
      ════════════════════════════════════════════════════════ */}
      <section className="relative isolate flex min-h-[240px] items-center overflow-hidden rounded-[28px] bg-ink-950 shadow-[0_30px_60px_-30px_rgba(11,14,36,0.55)]">
        <div className="absolute inset-0 -z-10">
          <img
            src="/explore.png"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-[70%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/75 to-ink-950/10" />
          <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.45),transparent)]" />
        </div>

        <div className="relative z-10 flex w-full flex-col items-start justify-between gap-8 p-7 sm:p-9 md:flex-row md:items-center">
          <div className="max-w-lg text-left">
            <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-white/50">Welcome back</p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.02] tracking-[-0.035em] text-white sm:text-[44px]">
              <span className="font-display italic font-normal text-white/90">{familyName}</span>
            </h1>
            <p className="mt-3 max-w-sm text-[14.5px] leading-relaxed text-white/65">
              This is your space to capture, celebrate and live your life together.
            </p>

            <button
              onClick={() => handleOpenPublish("all")}
              className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[13.5px] font-semibold text-ink-900 shadow-[0_12px_30px_-10px_rgba(155,77,255,0.6)] transition hover:-translate-y-0.5 active:scale-95"
            >
              <Plus size={16} strokeWidth={2.4} className="transition-transform duration-300 group-hover:rotate-90" />
              Create a moment
            </button>
          </div>

          {/* Right: Floating "Our Family Space" Glass Card (Live API Data) */}
          <div className="w-full md:w-auto self-end md:self-auto">
            <div className="min-w-[280px] rounded-[22px] border border-white/10 bg-white/[0.08] p-5 text-white backdrop-blur-xl sm:min-w-[340px]">
              {/* Header */}
              <div className="flex items-center justify-between gap-4 mb-3">
                <h3 className="text-[13.5px] font-semibold text-white">
                  Our Family Space
                </h3>
                <Link
                  href="/family"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-white/70 transition hover:text-white"
                >
                  Manage <Settings size={12} className="stroke-[2.2]" />
                </Link>
              </div>

              {/* Avatars Row */}
              <div className="flex items-center justify-between gap-2">
                {familyMembers.slice(0, 5).map((member, idx) => {
                  const avatarSrc = getMemberAvatar(member);
                  const displayName =
                    member.name ||
                    member.displayName ||
                    member.email?.split("@")[0] ||
                    `Member ${idx + 1}`;
                  return (
                    <div
                      key={member.id || member._id || idx}
                      className="flex flex-col items-center"
                    >
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={displayName}
                          className="h-10 w-10 rounded-full object-cover ring-2 ring-white/20"
                        />
                      ) : (
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-brand-100 text-[#4A3AFF] font-extrabold border-2 border-white shadow-sm flex items-center justify-center text-xs">
                          {displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="mt-1.5 max-w-[60px] truncate text-[12.5px] font-medium text-white/75">
                        {displayName}
                      </span>
                    </div>
                  );
                })}

                {/* +N Overflow Bubble */}
                {familyMembers.length > 5 && (
                  <div className="flex flex-col items-center">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-brand-50 border-2 border-white flex items-center justify-center text-[12.5px] font-bold text-[#4A3AFF] shadow-sm">
                      +{familyMembers.length - 5}
                    </div>
                    <span className="text-[11.5px] font-medium text-transparent mt-1">.</span>
                  </div>
                )}
              </div>

              {/* Status */}
              <div className="mt-3 border-t border-white/10 pt-3 text-left">
                <p className="text-[12.5px] font-medium text-white/45">
                  {familyMembers.length} {familyMembers.length === 1 ? "member" : "members"} &nbsp;•&nbsp; Private
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          2. STAT CARDS SECTION (5 COMPACT LIVE DATABASE CARDS)
      ════════════════════════════════════════════════════════ */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
        {/* Card 1: Moments */}
        <div className="surface-card p-5 text-left flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center">
              <Camera size={14} className="stroke-[2.2]" />
            </div>
            <span className="text-[12.5px] font-medium text-ink-500">Moments</span>
          </div>
          <div>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink-900 leading-none tabular-nums">
              {stats.totalMemories}
            </h2>
            <p className="mt-2 text-[12px] font-medium text-ink-400">
              +{stats.momentsThisMonth} this month
            </p>
          </div>
        </div>

        {/* Card 2: Albums */}
        <div className="surface-card p-5 text-left flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center">
              <FolderArchive size={14} className="stroke-[2.2]" />
            </div>
            <span className="text-[12.5px] font-medium text-ink-500">Albums</span>
          </div>
          <div>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink-900 leading-none tabular-nums">
              {stats.albumsCount}
            </h2>
            <p className="mt-2 text-[12px] font-medium text-ink-400">
              +{stats.albumsThisMonth} this month
            </p>
          </div>
        </div>

        {/* Card 3: Family Q&A */}
        <div className="surface-card p-5 text-left flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center">
              <HelpCircle size={14} className="stroke-[2.2]" />
            </div>
            <span className="text-[12.5px] font-medium text-ink-500">Family Q&A</span>
          </div>
          <div>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink-900 leading-none tabular-nums">
              {stats.qaCount}
            </h2>
            <p className="mt-2 text-[12px] font-medium text-ink-400">
              +{stats.qaThisMonth} this month
            </p>
          </div>
        </div>

        {/* Card 4: Milestones */}
        <div className="surface-card p-5 text-left flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center">
              <Flag size={14} className="stroke-[2.2]" />
            </div>
            <span className="text-[12.5px] font-medium text-ink-500">Milestones</span>
          </div>
          <div>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink-900 leading-none tabular-nums">
              {stats.milestonesCount}
            </h2>
            <Link
              href="/timeline"
              className="mt-2 inline-block text-[12px] font-medium text-brand-500 hover:underline"
            >
              Celebrate life
            </Link>
          </div>
        </div>

        {/* Card 5: Days Together */}
        <div className="surface-card p-5 text-left flex flex-col justify-between col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-500 flex items-center justify-center">
              <Users size={14} className="stroke-[2.2]" />
            </div>
            <span className="text-[12.5px] font-medium text-ink-500">Days Together</span>
          </div>
          <div>
            <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink-900 leading-none tabular-nums">
              {stats.daysTogether}
            </h2>
            <p className="mt-2 text-[12px] font-medium text-ink-400">
              and counting
            </p>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          3. MAIN CONTENT GRID (LEFT 2 COLS + RIGHT ACTIVITY COL)
      ════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">

        {/* ── LEFT 2 COLUMNS ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Top Row: Capture a moment + Recent Moments */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">

            {/* A. Capture a moment Card (4 Cols on md+) */}
            <div className="md:col-span-4 surface-card p-5 text-left flex flex-col justify-between">
              <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink-900 mb-3">
                Capture a moment
              </h3>
              <div className="grid grid-cols-2 gap-2.5 my-auto">
                {/* Voice */}
                <button
                  onClick={() => handleOpenPublish("voice")}
                  className="group flex flex-col items-center justify-center rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-3 transition-all hover:-translate-y-0.5 hover:border-brand-500/25 hover:bg-white hover:shadow-[var(--shadow-sm)] active:scale-95"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-500 shadow-[var(--shadow-xs)] ring-1 ring-ink-900/[0.06] transition-transform group-hover:scale-105">
                    <Mic size={16} className="stroke-[2]" />
                  </div>
                  <span className="mt-2 text-[12px] font-medium text-ink-700">
                    Voice
                  </span>
                </button>

                {/* Photo */}
                <button
                  onClick={() => handleOpenPublish("photo")}
                  className="group flex flex-col items-center justify-center rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-3 transition-all hover:-translate-y-0.5 hover:border-brand-500/25 hover:bg-white hover:shadow-[var(--shadow-sm)] active:scale-95"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-500 shadow-[var(--shadow-xs)] ring-1 ring-ink-900/[0.06] transition-transform group-hover:scale-105">
                    <Camera size={16} className="stroke-[2]" />
                  </div>
                  <span className="mt-2 text-[12px] font-medium text-ink-700">
                    Photo
                  </span>
                </button>

                {/* Video */}
                <button
                  onClick={() => handleOpenPublish("video")}
                  className="group flex flex-col items-center justify-center rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-3 transition-all hover:-translate-y-0.5 hover:border-brand-500/25 hover:bg-white hover:shadow-[var(--shadow-sm)] active:scale-95"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-500 shadow-[var(--shadow-xs)] ring-1 ring-ink-900/[0.06] transition-transform group-hover:scale-105">
                    <Video size={16} className="stroke-[2]" />
                  </div>
                  <span className="mt-2 text-[12px] font-medium text-ink-700">
                    Video
                  </span>
                </button>

                {/* Write */}
                <button
                  onClick={() => handleOpenPublish("text")}
                  className="group flex flex-col items-center justify-center rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-3 transition-all hover:-translate-y-0.5 hover:border-brand-500/25 hover:bg-white hover:shadow-[var(--shadow-sm)] active:scale-95"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-500 shadow-[var(--shadow-xs)] ring-1 ring-ink-900/[0.06] transition-transform group-hover:scale-105">
                    <PenLine size={16} className="stroke-[2]" />
                  </div>
                  <span className="mt-2 text-[12px] font-medium text-ink-700">
                    Write
                  </span>
                </button>
              </div>
            </div>

            {/* B. Recent Moments Media Rail (8 Cols on md+) - Live API */}
            <div className="md:col-span-8 surface-card p-5 text-left flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink-900">
                  Recent Moments
                </h3>
                <Link
                  href="/memories"
                  className="text-[12.5px] font-medium text-ink-500 transition hover:text-brand-500"
                >
                  View all
                </Link>
              </div>

              {/* 4 Cards Row or Clean Empty State */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {memoriesList.length > 0 ? (
                  memoriesList.slice(0, 4).map((item) => {
                    const isVoice = isVoiceMemory(item);
                    const isWritten = isWrittenMemory(item);
                    const isMilestone = isMilestoneMemory(item);
                    const cover = isVoice || isMilestone ? null : getMemoryCover(item);
                    const voiceUrl = normalizeMediaUrl(
                      item.audioUrl || item.mediaUrl || item.mediaList?.[0]?.mediaUrl || item.mediaList?.[0]?.url
                    );
                    const writtenText = String(
                      item.description || item.content || item.text || item.transcriptText || ""
                    ).trim();
                    const duration = isVoice
                      ? null
                      : item.duration || item.mediaDuration || null;

                    return (
                      <div
                        key={item._id || item.id}
                        onClick={() => handleOpenMemory(item)}
                        className="group cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-ink-100 border border-ink-200/60 shadow-xs">
                          {cover ? (
                            <img
                              src={cover}
                              alt={item.title || "Memory"}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : isVoice ? (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-50 via-brand-50 to-brand-100 p-1.5">
                              <div className="w-full min-w-0 rounded-xl rounded-bl-sm bg-white/95 border border-violet-100 px-1.5 py-1 shadow-sm" onClick={(event) => event.stopPropagation()}>
                                <audio
                                  controls
                                  preload="none"
                                  src={voiceUrl || undefined}
                                  aria-label={`Play voice memory: ${item.title || "Untitled Moment"}`}
                                  className="block w-full min-w-0 h-7"
                                />
                              </div>
                            </div>
                          ) : isWritten ? (
                            <div className="w-full h-full flex items-start bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 p-3 text-left">
                              <p className="text-[11.5px] sm:text-[12.5px] leading-relaxed text-ink-700 line-clamp-5 whitespace-pre-wrap break-words">
                                {writtenText || item.title || "Written memory"}
                              </p>
                            </div>
                          ) : isMilestone ? (
                            <div className="relative w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-100 p-3 text-center">
                              <div className="absolute inset-x-5 top-1/2 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
                              <div className="relative w-11 h-11 rounded-full bg-white border border-amber-200 shadow-[0_4px_12px_rgba(180,83,9,0.12)] flex items-center justify-center text-amber-600">
                                <Award size={22} strokeWidth={1.9} aria-hidden="true" />
                              </div>
                              <span className="mt-2 px-2 py-0.5 rounded-full bg-white/80 border border-amber-200/80 text-[8px] font-extrabold uppercase tracking-[0.12em] text-amber-700">
                                Life milestone
                              </span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-brand-50 to-brand-50 text-brand-500 p-2 text-center">
                              <Camera size={18} className="mb-1 opacity-70" />
                              <span className="text-[10.5px] font-bold text-ink-600 truncate max-w-full">
                                {item.title || "Moment"}
                              </span>
                            </div>
                          )}

                          {/* Duration / Type Pill */}
                          {duration && (
                            <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-xs text-[10.5px] font-bold text-white leading-none">
                              {duration}
                            </div>
                          )}
                        </div>
                        <h4 className="text-[13px] font-bold text-ink-900 mt-1.5 truncate group-hover:text-[#4A3AFF] transition-colors">
                          {item.title || "Untitled Moment"}
                        </h4>
                        <p className="text-[11.5px] font-medium text-ink-400">
                          {formatRelativeTime(item.occurredAt || item.createdAt)}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-2 sm:col-span-4 p-5 text-center border border-dashed border-ink-200 rounded-xl bg-ink-50/50 flex flex-col items-center justify-center">
                    <p className="text-xs font-semibold text-ink-600 mb-1.5">
                      No moments captured yet.
                    </p>
                    <button
                      onClick={() => handleOpenPublish("all")}
                      className="btn-primary h-9 px-4 text-[12.5px]"
                    >
                      <Plus size={12} /> Capture your first moment
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Row 2: Family Q&A Card (Live Database Prompts) */}
          <div className="surface-card p-5 text-left">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink-900">
                    Family Q&A
                  </h3>
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-wider text-brand-500">
                    Prompts
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-ink-500">
                  Get to know each other better. One question at a time.
                </p>
              </div>

              <Link
                href="/discover"
                className="btn-ghost h-9 whitespace-nowrap px-4 text-[12.5px]"
              >
                View Questions
              </Link>
            </div>

            {/* Q&A Questions Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {qaQuestions.length > 0 ? (
                qaQuestions.slice(0, 3).map((qa) => {
                  const responsesCount = Array.isArray(qa.responses)
                    ? qa.responses.length
                    : qa.responseCount || 0;
                  const authorName =
                    qa.creator?.displayName ||
                    qa.creator?.name ||
                    qa.authorName ||
                    "Family Prompt";
                  const authorAvatar = getMemberAvatar(qa.creator);
                  const responderAvatars = (qa.responses || [])
                    .map((r) => getMemberAvatar(r.user || r.author))
                    .filter(Boolean)
                    .slice(0, 3);
                  const isCompleted = responsesCount >= (familyMembers.length || 1);

                  return (
                    <div
                      key={qa._id || qa.id}
                      className="flex flex-col justify-between rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-4 transition-all hover:-translate-y-0.5 hover:border-ink-900/10 hover:bg-white hover:shadow-[var(--shadow-sm)]"
                    >
                      <div className="flex items-start gap-2.5">
                        {authorAvatar ? (
                          <img
                            src={authorAvatar}
                            alt={authorName}
                            className="w-7 h-7 rounded-full object-cover flex-shrink-0 border border-white shadow-xs"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-brand-100 text-[#4A3AFF] flex items-center justify-center font-bold text-[11.5px] flex-shrink-0">
                            {authorName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <p className="text-[13px] font-bold text-ink-900 leading-snug">
                          {qa.question}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-ink-100">
                        <span className="text-[11.5px] font-semibold text-ink-500">
                          {responsesCount}/{familyMembers.length || 1} answered
                        </span>
                        <div className="flex items-center -space-x-1.5">
                          {responderAvatars.map((src, idx) => (
                            <img
                              key={idx}
                              src={src}
                              alt="Answered"
                              className="w-5 h-5 rounded-full border border-white object-cover shadow-2xs"
                            />
                          ))}
                          {isCompleted ? (
                            <div className="w-5 h-5 rounded-full bg-brand-100 border border-white flex items-center justify-center text-[#4A3AFF]">
                              <Check size={10} className="stroke-[3]" />
                            </div>
                          ) : (
                            <button
                              onClick={() => handleOpenPublish("voice")}
                              className="w-5 h-5 rounded-full bg-brand-50 border border-white flex items-center justify-center text-[10.5px] font-bold text-[#4A3AFF] hover:bg-brand-100 transition-colors cursor-pointer"
                              title="Answer Prompt"
                            >
                              +
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                /* Interactive Starter Prompts when DB has no custom prompts yet */
                [
                  {
                    id: "starter-1",
                    question: "What was your favorite memory together this year?",
                    category: "Memories",
                  },
                  {
                    id: "starter-2",
                    question: "What advice would you give your younger self?",
                    category: "Wisdom",
                  },
                  {
                    id: "starter-3",
                    question: "What family tradition means the most to you?",
                    category: "Heritage",
                  },
                ].map((prompt, idx) => (
                  <div
                    key={prompt.id}
                    className="flex flex-col justify-between rounded-2xl border border-ink-900/[0.06] bg-ink-50/60 p-4 transition-all hover:-translate-y-0.5 hover:border-ink-900/10 hover:bg-white hover:shadow-[var(--shadow-sm)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-brand-50 text-[#4A3AFF] flex items-center justify-center flex-shrink-0 font-bold text-[11.5px]">
                        Q{idx + 1}
                      </div>
                      <p className="text-[13px] font-bold text-ink-900 leading-snug">
                        {prompt.question}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-ink-100">
                      <span className="text-[11px] font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">
                        {prompt.category}
                      </span>
                      <button
                        onClick={() => handleOpenPublish("voice")}
                        className="text-[11.5px] font-bold text-[#4A3AFF] hover:underline cursor-pointer"
                      >
                        Answer prompt →
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Row 3: Our Life Timeline (Live Database Milestones) */}
          <div className="surface-card p-5 text-left">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink-900">
                Our Life Timeline
              </h3>
              <Link
                href="/timeline"
                className="text-[12.5px] font-medium text-ink-500 transition hover:text-brand-500"
              >
                View full timeline
              </Link>
            </div>

            {/* Timeline Horizontal Line with Nodes */}
            <div className="relative pt-3 pb-1 overflow-x-auto">
              {/* Connected Line */}
              <div className="absolute top-[26px] left-6 right-6 h-0.5 bg-brand-100 border-dashed border-b border-brand-300" />

              <div className="flex items-start justify-between gap-4 min-w-[540px] relative z-10 px-2">
                {latestTimelineMilestones.length > 0 ? (
                  latestTimelineMilestones.map((mile) => (
                    <div
                      key={mile.id || mile.year}
                      onClick={() => mile.raw && handleOpenMemory(mile.raw)}
                      className="flex flex-col items-center text-center cursor-pointer group"
                    >
                      <span className="text-[12px] font-extrabold text-ink-500 mb-1 group-hover:text-[#4A3AFF] transition-colors">
                        {mile.isUpcoming ? `Upcoming · ${mile.year}` : mile.year}
                      </span>
                      <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white shadow-sm ring-2 ring-brand-100 bg-ink-100 group-hover:scale-105 group-hover:ring-[#4A3AFF] transition-all">
                        <img
                          src={mile.image}
                          alt={mile.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[11.5px] font-semibold text-ink-700 mt-1.5 max-w-[85px] leading-tight truncate group-hover:text-[#4A3AFF] transition-colors">
                        {mile.label}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-2 text-center text-ink-400 w-full">
                    <span className="text-xs font-medium">Add key milestones to build your family story line.</span>
                  </div>
                )}

                {/* Add Milestone Dashed Button */}
                <div className="flex flex-col items-center text-center">
                  <span className="text-[12px] font-extrabold text-transparent mb-1">
                    .
                  </span>
                  <button
                    onClick={() => handleOpenPublish("milestone")}
                    className="w-9 h-9 rounded-full border-2 border-dashed border-ink-300 hover:border-[#4A3AFF] flex items-center justify-center text-ink-400 hover:text-[#4A3AFF] bg-white transition-colors cursor-pointer"
                  >
                    <Plus size={16} className="stroke-[2.2]" />
                  </button>
                  <span className="text-[11.5px] font-semibold text-ink-500 mt-1.5 leading-tight">
                    Add
                    <br />
                    milestone
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* ── RIGHT COLUMN: RECENT ACTIVITY (Live Notifications / Actions) ── */}
        <div className="xl:col-span-1 space-y-5">
          <div className="surface-card p-5 text-left">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-ink-900">
                Recent Activity
              </h3>
              <Link
                href="/memories"
                className="text-[12.5px] font-medium text-ink-500 transition hover:text-brand-500"
              >
                View all
              </Link>
            </div>

            {/* Activity List */}
            <div className="divide-y divide-ink-100">
              {recentActivities.length > 0 ? (
                recentActivities.map((act) => (
                  <div
                    key={act.id}
                    onClick={() => act.memory && handleOpenMemory(act.memory)}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-ink-50/50 transition-colors rounded-lg px-1.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {act.avatar ? (
                        <img
                          src={act.avatar}
                          alt={act.user}
                          className="w-8 h-8 rounded-full object-cover flex-shrink-0 border border-white shadow-2xs"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cobalt to-violet text-white font-black text-xs flex items-center justify-center flex-shrink-0 border border-white shadow-2xs">
                          {(act.user || "U").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[12.5px] text-ink-600 truncate">
                          <span className="font-bold text-ink-900">{act.user}</span>{" "}
                          {act.action}
                        </p>
                        <p className="text-[13px] font-bold text-ink-900 truncate">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-ink-400 font-medium mt-0.5">
                          {act.timeAgo}
                        </p>
                      </div>
                    </div>

                    {/* Right Media Thumbnail */}
                    {act.thumb && (
                      <div className="w-12 h-8 rounded-md overflow-hidden bg-ink-100 flex-shrink-0 border border-ink-200/60 shadow-2xs">
                        <img
                          src={act.thumb}
                          alt={act.title || "thumbnail"}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-ink-400">
                  <p className="text-xs font-semibold">No recent activity yet</p>
                  <p className="text-[11.5px] mt-1 text-ink-500">
                    Capture a moment to begin your family story.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* ════════════════════════════════════════════════════════
          4. BOTTOM SECURITY & PRIVACY PILL
      ════════════════════════════════════════════════════════ */}
      <div className="flex justify-center pt-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-ink-900/[0.06] bg-white px-5 py-2.5 text-[12.5px] font-semibold text-ink-600 shadow-2xs">
          <Lock size={12} className="text-ink-500" />
          <span>Your space is private, secure and always yours.</span>
        </div>
      </div>

    </div>
  );
}
