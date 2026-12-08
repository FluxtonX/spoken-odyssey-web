"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Mic, FileText, Image as ImageIcon, Play, Plus, Search, LayoutGrid, List, Lock, Lightbulb, Film, Glasses, ChevronRight, ChevronDown, Award } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Tabs from "@/components/ui/Tabs";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import clsx from "clsx";
import { useAuth } from "@/context/AuthProvider";
import { getMemoriesFromBackend, normalizeMediaUrl } from "@/services/backend";
import VoicePlayer from "@/components/ui/VoicePlayer";
import CardMediaSlider from "@/components/ui/CardMediaSlider";
import TaggedMembersBadge from "@/components/ui/TaggedMembersBadge";
import TimeCapsuleCountdown from "@/components/ui/TimeCapsuleCountdown";

export default function MyArchive() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeType, setActiveType] = useState("All");
  const [activeYear, setActiveYear] = useState("All");
  const [viewMode, setViewMode] = useState("grid"); // "grid" or "list"
  const [sortOrder, setSortOrder] = useState("newest"); // "newest" or "oldest"

  const types = ["All", "Voice", "Photos", "Written", "Glasses"];
  const years = ["All", "2026", "2025", "2024", "2023", "2022"];
  
  const { isAuthenticated, firebaseUser, getToken } = useAuth();
  const [userMemories, setUserMemories] = useState([]);
  const [isLoadingMemories, setIsLoadingMemories] = useState(true);

  // Progressive Chunk Loading (12 items per batch)
  const [visibleCount, setVisibleCount] = useState(12);

  // The shared top bar broadcasts its search text; filter this archive with it.
  useEffect(() => {
    const onDashboardSearch = (event) => setSearchQuery(event.detail || "");
    window.addEventListener("dashboard:search", onDashboardSearch);
    return () => window.removeEventListener("dashboard:search", onDashboardSearch);
  }, []);

  useEffect(() => {
    setVisibleCount(12);
  }, [activeType, activeYear, searchQuery, sortOrder]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 700) {
        setVisibleCount((prev) => prev + 12);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Card Audio Player State
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const audioPlayerRef = useRef(null);
  const [cardAudioDurations, setCardAudioDurations] = useState({});
  const [cardAudioCurrentTime, setCardAudioCurrentTime] = useState(0);

  const formatSecs = (secs) => {
    if (!secs || isNaN(secs)) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const formatDateSafely = (dateVal, memoryItem) => {
    if (!dateVal && memoryItem?.year) {
      return memoryItem.month ? `${memoryItem.month} ${memoryItem.year}` : String(memoryItem.year);
    }
    if (!dateVal) return "Recent";
    const strVal = String(dateVal).trim();
    if (/^\d{4}$/.test(strVal)) {
      return memoryItem?.month ? `${memoryItem.month} ${strVal}` : strVal;
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return strVal;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const isVideoLike = (url, mimeType = "", type = "") => {
    const cleanUrl = typeof url === "string" ? url.split("?")[0] : "";
    return (
      String(mimeType || "").toLowerCase().startsWith("video/") ||
      String(type || "").toLowerCase() === "video" ||
      cleanUrl.startsWith("data:video/") ||
      /\.(mp4|webm|mov|avi|m4v)$/i.test(cleanUrl)
    );
  };

  const getMemoryMediaSources = (memory) => {
    const items = [];
    const addItem = (url, type = "image", mimeType = "") => {
      if (!url || typeof url !== "string") return;
      const mediaType = isVideoLike(url, mimeType, type) ? "video" : "image";
      const normUrl = normalizeMediaUrl(url);
      if (!normUrl) return;
      const cleanKey = normUrl.split("?")[0].split("/").pop();
      if (!items.some(i => i.url === normUrl || (cleanKey && i.url.split("?")[0].split("/").pop() === cleanKey))) {
        items.push({ url: normUrl, type: mediaType });
      }
    };

    if (Array.isArray(memory.mediaList)) {
      memory.mediaList.forEach((item) => addItem(item?.mediaUrl || item?.url, item?.type, item?.mediaMimeType));
    }
    if (Array.isArray(memory.media)) {
      memory.media.forEach((item) => {
        if (typeof item === "string") addItem(item);
        else addItem(item?.url || item?.mediaUrl, item?.type, item?.mediaMimeType || item?.mimeType);
      });
    } else if (memory.media) {
      addItem(typeof memory.media === "string" ? memory.media : (memory.media.url || memory.media.mediaUrl), memory.media.type, memory.media.mediaMimeType);
    }
    if (Array.isArray(memory.images)) memory.images.forEach((img) => addItem(typeof img === "string" ? img : img?.url, "image"));
    if (Array.isArray(memory.videos)) memory.videos.forEach((vid) => addItem(typeof vid === "string" ? vid : vid?.url, "video"));

    addItem(memory.videoUrl, "video");
    addItem(memory.mediaUrl, undefined, memory.mediaMimeType);
    addItem(memory.image, "image");
    addItem(memory.cover, "image");
    addItem(memory.imageUrl, "image");
    addItem(memory.coverImageUrl, "image");

    const firstVideo = items.find((item) => item.type === "video")?.url;
    const firstImage = items.find((item) => item.type === "image")?.url;
    return { items, video: firstVideo, image: firstImage };
  };

  const getMemoryId = (memory) => memory?.id || memory?._id;

  const getMemoryDuplicateKey = (memory) => {
    const title = String(memory?.title || "").trim().toLowerCase();
    if (!title) return "";
    const rawDate = memory?.createdAt || memory?.occurredAt || memory?.date || "";
    const parsedDate = new Date(rawDate);
    const day = Number.isNaN(parsedDate.getTime()) ? String(rawDate).slice(0, 10) : parsedDate.toISOString().slice(0, 10);
    return `${title}_${day}`;
  };

  const mergeUniqueMemories = (primary, secondary = []) => {
    const byId = new Map();

    [...primary, ...secondary].forEach((memory) => {
      if (!memory) return;
      const id = getMemoryId(memory);
      if (id && byId.has(id)) return;
      const key = id || `memory-${byId.size}-${Math.random()}`;
      byId.set(key, memory);
    });

    return Array.from(byId.values());
  };

  const loadMemories = async () => {
    let localMems = [];
    try {
      const userKey = firebaseUser?.uid ? `spokenOdysseyLocalMemories_${firebaseUser.uid}` : "spokenOdysseyLocalMemories";
      const saved = localStorage.getItem(userKey) || localStorage.getItem("spokenOdysseyLocalMemories");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) localMems = parsed;
      }
    } catch (e) {
      console.warn("Could not read local memories:", e);
    }

    if (localMems.length > 0) {
      setUserMemories(mergeUniqueMemories(localMems));
      setIsLoadingMemories(false);
    } else {
      setIsLoadingMemories(true);
    }

    let backendMems = [];
    if (isAuthenticated && firebaseUser) {
      try {
        const token = await getToken();
        const mems = await getMemoriesFromBackend(token);
        if (Array.isArray(mems)) backendMems = mems;
      } catch (error) {
        console.warn("Could not load backend memories:", error.message);
      }
    }

    setUserMemories(backendMems.length > 0 ? mergeUniqueMemories(backendMems, localMems) : mergeUniqueMemories(localMems));
    setIsLoadingMemories(false);
  };

  useEffect(() => {
    loadMemories();

    const handleMemoryPublished = (e) => {
      const newMemory = e?.detail?.memory;
      if (newMemory) {
        setUserMemories((prev) => mergeUniqueMemories([newMemory], prev));
      } else {
        loadMemories();
      }
    };

    const handleMemoryDeleted = (e) => {
      const deletedId = e?.detail?.id;
      if (deletedId) {
        setUserMemories((prev) => prev.filter((m) => (m.id || m._id) !== deletedId));
      } else {
        loadMemories();
      }
    };

    const handleMemoryUpdated = () => {
      loadMemories();
    };

    window.addEventListener("memoryPublished", handleMemoryPublished);
    window.addEventListener("memoryDeleted", handleMemoryDeleted);
    window.addEventListener("memoryUpdated", handleMemoryUpdated);

    return () => {
      window.removeEventListener("memoryPublished", handleMemoryPublished);
      window.removeEventListener("memoryDeleted", handleMemoryDeleted);
      window.removeEventListener("memoryUpdated", handleMemoryUpdated);
    };
  }, [isAuthenticated, firebaseUser, getToken]);

  // Auto open memory view modal if memoryId is passed in URL query parameters
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const memId = urlParams.get("memoryId");
      if (memId) {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("openMemoryView", { detail: { id: memId, memoryId: memId } }));
        }, 350);
      }
    }
  }, []);

  // Play/pause card audio directly with dynamic time tracking
  const handleToggleCardAudio = (e, memory) => {
    e.stopPropagation();
    const memId = memory._id || memory.id;
    const rawAudio = 
      memory.audioUrl || 
      memory.audio || 
      memory.mediaUrl || 
      memory.url || 
      memory.fileUrl || 
      memory.mediaList?.[0]?.mediaUrl || 
      memory.mediaList?.[0]?.url || 
      memory.path;
    const audioSrc = normalizeMediaUrl(rawAudio);

    if (!audioSrc) return;

    if (playingAudioId === memId) {
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
      setPlayingAudioId(null);
    } else {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      const audio = new Audio(audioSrc);
      audioPlayerRef.current = audio;

      audio.onloadedmetadata = () => {
        setCardAudioDurations((prev) => ({ ...prev, [memId]: audio.duration }));
      };
      audio.ontimeupdate = () => {
        setCardAudioCurrentTime(audio.currentTime);
      };
      audio.onended = () => setPlayingAudioId(null);

      audio.play().catch(console.error);
      setPlayingAudioId(memId);
    }
  };

  // Filter and sort memories dynamically
  const filteredMemories = useMemo(() => {
    let result = [...userMemories];

    // Filter by type
    if (activeType !== "All") {
      result = result.filter((m) => {
        if (!m) return false;
        const t = (m.type || "").toLowerCase();
        if (activeType === "Glasses") {
          return m.deviceSource === "AI_GLASSES" || (Array.isArray(m.tags) && (m.tags.includes("ai-glasses") || m.tags.includes("glasses")));
        }
        if (activeType === "Voice") {
          const sources = getMemoryMediaSources(m);
          return !sources.video && (t === "voice" || t === "audio" || !!m.audioUrl || !!m.audio);
        }
        if (activeType === "Photos") return t === "photo" || t === "photos" || t === "visual" || t === "image" || !!m.image || !!m.cover || (Array.isArray(m.media) && m.media.length > 0);
        if (activeType === "Written") return t === "text" || t === "written" || t === "milestone" || t === "thought";
        return true;
      });
    }

    // Filter by year
    if (activeYear !== "All") {
      result = result.filter((m) => {
        const dateStr = (m.date || m.occurredAt || m.createdAt || "").toString();
        if (!dateStr) return false;
        return dateStr.includes(activeYear) || new Date(dateStr).getFullYear().toString() === activeYear;
      });
    }

    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((m) => {
        const titleMatch = (m.title || "").toLowerCase().includes(q);
        const descMatch = (m.description || "").toLowerCase().includes(q);
        const tagMatch = (m.tags || []).some((t) => t.toLowerCase().includes(q));
        return titleMatch || descMatch || tagMatch;
      });
    }

    // Sort
    result.sort((a, b) => {
      const dateA = new Date(a.date || a.createdAt || a.occurredAt || 0).getTime();
      const dateB = new Date(b.date || b.createdAt || b.occurredAt || 0).getTime();
      if (sortOrder === "newest") {
        return dateB - dateA;
      } else {
        return dateA - dateB;
      }
    });

    return result;
  }, [userMemories, searchQuery, activeType, activeYear, sortOrder]);

  const openPublishModal = () => {
    window.dispatchEvent(new Event("openPublishModal"));
  };

  const getIconForType = (typeStr) => {
    const type = (typeStr || "").toLowerCase();
    if (type === "voice" || type === "audio") return <Mic size={16} strokeWidth={2.5} className="text-amber-500" />;
    if (type === "text" || type === "written") return <FileText size={16} strokeWidth={2.5} className="text-emerald-500" />;
    if (type === "thought") return <Lightbulb size={16} strokeWidth={2.5} className="text-violet-500" />;
    if (type === "photo" || type === "visual" || type === "image") return <ImageIcon size={16} strokeWidth={2.5} className="text-blue-500" />;
    return <FileText size={16} strokeWidth={2.5} className="text-ink-500" />;
  };

  const getTypeLabel = (typeStr) => {
    const type = (typeStr || "").toLowerCase();
    if (type === "voice" || type === "audio") return "VOICE";
    if (type === "text" || type === "written") return "WRITTEN";
    if (type === "thought") return "THOUGHT";
    if (type === "photo" || type === "visual" || type === "image") return "PHOTO";
    return "MEMORY";
  };

  const getTypeColorClass = (typeStr) => {
    const type = (typeStr || "").toLowerCase();
    if (type === "voice" || type === "audio") return "text-amber-500";
    if (type === "text" || type === "written") return "text-emerald-500";
    if (type === "thought") return "text-violet-500";
    if (type === "photo" || type === "visual" || type === "image") return "text-blue-500";
    return "text-ink-500";
  };

  const hasActiveFilters = activeType !== "All" || activeYear !== "All" || !!searchQuery;
  const clearFilters = () => {
    setSearchQuery("");
    setActiveType("All");
    setActiveYear("All");
  };

  return (
    <div className="relative w-full pb-24 md:pb-8">
      <PageHeader
        eyebrow="Your archive"
        title="My"
        accent="Odyssey"
        description={
          isLoadingMemories
            ? "Gathering your memories…"
            : hasActiveFilters
              ? `${filteredMemories.length} of ${userMemories.length} memories match your filters`
              : `${userMemories.length} ${userMemories.length === 1 ? "memory" : "memories"} in your archive`
        }
        actions={
          <Button icon={Plus} onClick={openPublishModal}>
            Add memory
          </Button>
        }
      />

      {/* Toolbar: type tabs, then year / sort / view controls. Stacks on mobile, single row on laptop. */}
      <div className="sticky-toolbar mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          ariaLabel="Memory type"
          items={types.map((type) => ({ id: type, label: type }))}
          value={activeType}
          onChange={setActiveType}
        />

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <label className="relative flex h-10 w-full items-center sm:w-56">
            <span className="sr-only">Search your memories</span>
            <Search size={15} className="pointer-events-none absolute left-3.5 text-ink-500" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search memories…"
              className="h-10 w-full rounded-full border border-ink-900/[0.08] bg-white pl-9 pr-3 text-[13.5px] text-ink-800 shadow-[var(--shadow-xs)] placeholder:text-ink-400 transition hover:border-ink-900/20 focus:border-brand-500/60 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            />
          </label>
          <ToolbarSelect label="Year" value={activeYear} onChange={setActiveYear}>
            {years.map((year) => (
              <option key={year} value={year}>
                {year === "All" ? "All years" : year}
              </option>
            ))}
          </ToolbarSelect>

          <ToolbarSelect label="Sort" value={sortOrder} onChange={setSortOrder}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </ToolbarSelect>

          <div
            role="group"
            aria-label="Layout"
            className="flex h-10 shrink-0 items-center rounded-full border border-ink-900/[0.08] bg-white p-1 shadow-[var(--shadow-xs)]"
          >
            {[
              { id: "grid", icon: LayoutGrid, label: "Grid view" },
              { id: "list", icon: List, label: "List view" },
            ].map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                aria-label={label}
                aria-pressed={viewMode === id}
                className={clsx(
                  "flex h-8 w-9 items-center justify-center rounded-full transition",
                  viewMode === id ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-900"
                )}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {isLoadingMemories && userMemories.length === 0 ? (
        <div className="columns-1 gap-5 sm:columns-2 xl:columns-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="mb-5 break-inside-avoid overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white">
              {i % 2 === 0 && <Skeleton className="h-48 w-full rounded-none" />}
              <div className="p-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-4 h-5 w-3/4" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredMemories.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Search}
            title="No memories match your filters"
            description="Try a different type or year, or clear the search to see your whole archive."
            action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
          />
        ) : (
          <EmptyState
            icon={Mic}
            title="Your Odyssey starts here"
            description="Record a voice note, upload photos or write a story — every memory you add appears in this archive."
            action={<Button icon={Plus} onClick={openPublishModal}>Add your first memory</Button>}
          />
        )
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white shadow-[var(--shadow-xs)]">
          {filteredMemories.slice(0, visibleCount).map((memory, index) => {
            const view = describeMemory(memory);
            return (
              <div
                key={getMemoryId(memory) || index}
                {...activate(() => openMemory(memory, view.dateStr))}
                className={clsx(
                  "group flex cursor-pointer items-center gap-3.5 px-4 py-3.5 outline-none transition hover:bg-ink-50/70 focus-visible:bg-ink-50 sm:gap-4 sm:px-5",
                  index > 0 && "border-t border-ink-900/[0.06]"
                )}
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  {view.coverImg ? (
                    <img src={view.coverImg} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className={clsx("flex h-full w-full items-center justify-center", view.kind.tile)}>
                      <view.kind.icon size={20} strokeWidth={1.8} />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {view.isPrivate && <Lock size={13} className="shrink-0 text-ink-500" aria-label="Private" />}
                    <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink-900 transition-colors group-hover:text-brand-500">
                      {memory.title || "Untitled memory"}
                    </h3>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-500">
                    <view.kind.icon size={12} className="text-ink-500" aria-hidden="true" />
                    {view.kind.label}
                    <span className="text-ink-300">·</span>
                    {view.dateStr}
                    {view.isGlasses && (
                      <>
                        <span className="text-ink-300">·</span>
                        <Glasses size={12} className="text-ink-500" aria-hidden="true" /> Glasses
                      </>
                    )}
                  </p>
                </div>
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                  {(memory.unlockAt || memory.isVaultLocked) && <TimeCapsuleCountdown unlockAt={memory.unlockAt} />}
                  <TaggedMembersBadge memory={memory} />
                </div>
                <ChevronRight size={16} className="shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="columns-1 gap-5 sm:columns-2 xl:columns-3">
          {filteredMemories.slice(0, visibleCount).map((memory, index) => {
            const view = describeMemory(memory);
            const tags = (memory.tags || []).filter(Boolean);
            return (
              <article
                key={getMemoryId(memory) || index}
                {...activate(() => openMemory(memory, view.dateStr))}
                className="group mb-5 flex cursor-pointer break-inside-avoid flex-col overflow-hidden rounded-[20px] border border-ink-900/[0.06] bg-white shadow-[var(--shadow-xs)] outline-none transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] focus-visible:ring-2 focus-visible:ring-brand-500/40"
              >
                {/* Media */}
                {view.mediaItems.length > 0 ? (
                  <CardMediaSlider mediaItems={view.mediaItems} title={memory.title} />
                ) : view.coverVid ? (
                  <div className="relative aspect-video w-full bg-ink-900">
                    <video src={view.coverVid} className="h-full w-full object-cover opacity-80" preload="metadata" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-lg">
                        <Play size={20} fill="currentColor" className="ml-0.5" />
                      </span>
                    </span>
                  </div>
                ) : null}

                {/* Body */}
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold", view.kind.chip)}>
                      <view.kind.icon size={12} strokeWidth={2.2} aria-hidden="true" />
                      {view.kind.label}
                    </span>
                    <span className="flex items-center gap-1.5 text-[12.5px] text-ink-500">
                      {view.isPrivate && <Lock size={12} className="text-ink-500" aria-label="Private" />}
                      {view.dateStr}
                    </span>
                  </div>

                  {(view.isGlasses || memory.unlockAt || memory.isVaultLocked) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {view.isGlasses && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11.5px] font-medium text-brand-700">
                          <Glasses size={12} aria-hidden="true" /> Glasses POV
                        </span>
                      )}
                      {(memory.unlockAt || memory.isVaultLocked) && <TimeCapsuleCountdown unlockAt={memory.unlockAt} />}
                    </div>
                  )}

                  <h3
                    className={clsx(
                      "mt-3.5 text-[18px] font-semibold leading-snug tracking-[-0.02em] text-ink-900 transition-colors group-hover:text-brand-500",
                      view.isWritten && !view.hasMedia && "font-display text-[22px] font-normal leading-[1.25]"
                    )}
                  >
                    {memory.title || "Untitled memory"}
                  </h3>

                  {(memory.description || view.isVoice) && (
                    <p className={clsx("mt-2 text-[14.5px] leading-relaxed text-ink-500", view.isWritten && !view.hasMedia ? "line-clamp-5" : "line-clamp-3")}>
                      {memory.description || "No transcript yet for this voice memory."}
                    </p>
                  )}

                  {view.isVoice && (
                    <div className="mt-4" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <VoicePlayer memory={memory} />
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink-900/[0.06] pt-4">
                    <div className="flex min-w-0 items-center gap-2">
                      <AuthorAvatar name={memory.ownerDisplayName} src={memory.ownerAvatarUrl} />
                      {tags.length > 0 ? (
                        <div className="flex min-w-0 flex-wrap gap-1.5">
                          {tags.slice(0, 2).map((tag) => (
                            <span key={tag} className="max-w-[120px] truncate rounded-full bg-ink-50 px-2.5 py-0.5 text-[11.5px] font-medium text-ink-600">
                              #{tag}
                            </span>
                          ))}
                          {tags.length > 2 && <span className="text-[11.5px] font-medium text-ink-500">+{tags.length - 2}</span>}
                        </div>
                      ) : (
                        <span className="truncate text-[12.5px] text-ink-500">{memory.ownerDisplayName || "You"}</span>
                      )}
                    </div>
                    <TaggedMembersBadge memory={memory} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {visibleCount < filteredMemories.length && (
        <div className="flex justify-center pt-4">
          <Button variant="secondary" onClick={() => setVisibleCount((prev) => prev + 12)}>
            Show more ({filteredMemories.length - visibleCount} remaining)
          </Button>
        </div>
      )}
    </div>
  );

  // --- render helpers (hoisted function declarations; no state) ---

  function describeMemory(memory) {
    const normType = (memory.type || "").toLowerCase();
    const isVoice = normType === "voice" || normType === "audio" || !!memory.audioUrl || !!memory.audio;
    const sources = isVoice ? { items: [], video: null, image: null } : getMemoryMediaSources(memory);
    const coverImg = normalizeMediaUrl(sources.image);
    const coverVid = normalizeMediaUrl(sources.video);
    const isVideo = !isVoice && (normType === "video" || !!coverVid);
    const isWritten = !isVideo && !isVoice && ["written", "text", "thought", "milestone"].includes(normType);
    const hasMedia = !isVoice && (sources.items?.length > 0 || !!coverImg || !!coverVid);

    let kind = KINDS.photo;
    if (isVoice) kind = KINDS.voice;
    else if (isVideo) kind = KINDS.video;
    else if (normType === "milestone") kind = KINDS.milestone;
    else if (normType === "thought") kind = KINDS.thought;
    else if (isWritten) kind = KINDS.written;

    return {
      kind,
      isVoice,
      isVideo,
      isWritten,
      hasMedia,
      coverImg,
      coverVid,
      mediaItems: sources.items || [],
      isPrivate: memory.privacy === "Private" || memory.visibility === "Private",
      isGlasses: memory.deviceSource === "AI_GLASSES",
      dateStr: formatDateSafely(memory.date || memory.createdAt || memory.occurredAt),
    };
  }

  function openMemory(memory, dateStr) {
    window.dispatchEvent(new CustomEvent("openMemoryView", { detail: { ...memory, date: dateStr } }));
  }
}

// Visual language for each memory type: label, icon, chip colours and list-tile colours.
const KINDS = {
  voice: { label: "Voice", icon: Mic, chip: "bg-amber-50 text-amber-700", tile: "bg-ink-900 text-white" },
  video: { label: "Video", icon: Film, chip: "bg-pink-50 text-pink-600", tile: "bg-pink-50 text-pink-500" },
  photo: { label: "Photo", icon: ImageIcon, chip: "bg-blue-50 text-blue-600", tile: "bg-blue-50 text-blue-500" },
  written: { label: "Written", icon: FileText, chip: "bg-emerald-50 text-emerald-700", tile: "bg-[#FBF7F0] text-amber-700" },
  thought: { label: "Thought", icon: Lightbulb, chip: "bg-violet-50 text-violet-600", tile: "bg-violet-50 text-violet-500" },
  milestone: { label: "Milestone", icon: Award, chip: "bg-amber-50 text-amber-700", tile: "bg-[#FDEFD3] text-amber-700" },
};

// Makes a non-button element keyboard-activatable (Enter / Space) like a button.
function activate(onActivate) {
  return {
    role: "button",
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onActivate();
      }
    },
  };
}

function AuthorAvatar({ name, src }) {
  const initial = String(name || "Y").trim().charAt(0).toUpperCase() || "Y";
  const normalized = src ? normalizeMediaUrl(src) : null;
  return normalized ? (
    <img src={normalized} alt={name || "Author"} className="h-7 w-7 shrink-0 rounded-full object-cover ring-2 ring-white" />
  ) : (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-violet text-[11.5px] font-semibold text-white"
    >
      {initial}
    </span>
  );
}

function ToolbarSelect({ label, value, onChange, children }) {
  return (
    <label className="relative flex h-10 min-w-0 flex-1 items-center sm:flex-none">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-full border border-ink-900/[0.08] bg-white pl-4 pr-9 text-[13.5px] font-medium text-ink-700 shadow-[var(--shadow-xs)] transition hover:border-ink-900/20 focus:border-brand-500/60 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
      >
        {children}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3 text-ink-500" aria-hidden="true" />
    </label>
  );
}
