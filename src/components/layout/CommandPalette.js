"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Search, X, Loader2, CornerDownLeft, ArrowRight, Plus, User, BookOpen, Image as ImageIcon,
  Home, Archive, Globe, Users, Clock, Sparkles, Repeat2, Bell, Settings, LifeBuoy, CreditCard,
} from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import { searchOnBackend, normalizeMediaUrl } from "@/services/backend";

/**
 * CommandPalette — global quick search & navigation for the signed-in app.
 * Open with ⌘K / Ctrl+K, or `openCommandPalette()` from anywhere (e.g. the top-bar search button).
 */
const OPEN_EVENT = "so:command-palette";

export function openCommandPalette() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_EVENT));
}

const PAGES = [
  { label: "Home", href: "/home", icon: Home, keywords: "dashboard start" },
  { label: "Odyssey", href: "/memories", icon: Archive, keywords: "memories archive my" },
  { label: "Timeline", href: "/timeline", icon: Clock, keywords: "years history" },
  { label: "Albums", href: "/albums", icon: ImageIcon, keywords: "collections photos" },
  { label: "Insights", href: "/insights", icon: Sparkles, keywords: "stats analytics" },
  { label: "Then & Now", href: "/then-now", icon: Repeat2, keywords: "compare periods" },
  { label: "Family", href: "/family", icon: Users, keywords: "circle members invite tree" },
  { label: "Discover", href: "/discover", icon: Globe, keywords: "explore public stories" },
  { label: "Notifications", href: "/notifications", icon: Bell, keywords: "alerts activity" },
  { label: "Profile", href: "/profile", icon: User, keywords: "me account" },
  { label: "Settings", href: "/settings", icon: Settings, keywords: "privacy security preferences" },
  { label: "Subscription", href: "/subscription", icon: CreditCard, keywords: "plan billing storage" },
  { label: "Support", href: "/support", icon: LifeBuoy, keywords: "help contact" },
];

const TYPE_ICON = { voice: "🎙", audio: "🎙", photo: "🖼", video: "🎬" };

export default function CommandPalette() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Results are tagged with the query they belong to, so "searching" can be derived instead of stored.
  const [results, setResults] = useState({ query: "", memories: [], albums: [], people: [] });
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const trimmedQuery = query.trim().toLowerCase();
  const isSearching = !!trimmedQuery && results.query !== trimmedQuery;

  // Open via ⌘K / Ctrl+K or the custom event (fresh state each time); close with Escape.
  useEffect(() => {
    const openFresh = () => {
      setQuery("");
      setResults({ query: "", memories: [], albums: [], people: [] });
      setActiveIndex(0);
      setOpen(true);
    };
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (openRef.current) setOpen(false);
        else openFresh();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_EVENT, openFresh);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_EVENT, openFresh);
    };
  }, []);

  // Lock page scroll and focus the field while open.
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      document.body.style.overflow = previousOverflow;
      clearTimeout(focusTimer);
    };
  }, [open]);

  // Debounced search across the server and the user's own cached memories.
  useEffect(() => {
    const q = trimmedQuery;
    if (!open || !q) return undefined;
    const handle = setTimeout(async () => {
      let backend = null;
      try {
        const token = await getToken?.();
        if (token) backend = await searchOnBackend(token, q);
      } catch (err) {
        console.warn("Quick search failed:", err?.message);
      }

      let local = [];
      try {
        const parsed = JSON.parse(localStorage.getItem("spokenOdysseyLocalMemories") || "[]");
        local = Array.isArray(parsed) ? parsed : [];
      } catch {
        local = [];
      }
      const localMatches = local
        .filter((m) =>
          [m.title, m.description, ...(m.tags || [])].some((v) => String(v || "").toLowerCase().includes(q))
        )
        .map((m) => ({ id: m._id || m.id, title: m.title, description: m.description, type: m.type, date: m.date || m.createdAt }));

      const memories = [...(backend?.memories || []), ...localMatches].filter(
        (item, index, all) => item?.id && index === all.findIndex((other) => other.id === item.id)
      );

      setResults({
        query: q,
        memories: memories.slice(0, 6),
        albums: (Array.isArray(backend?.albums) ? backend.albums : []).slice(0, 4),
        people: (Array.isArray(backend?.people) ? backend.people : []).slice(0, 4),
      });
      setActiveIndex(0);
    }, 200);
    return () => clearTimeout(handle);
  }, [trimmedQuery, open, getToken]);

  const close = () => setOpen(false);
  const go = (href) => {
    close();
    router.push(href);
  };

  // One flat, ordered list of selectable items (drives keyboard navigation).
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        { key: "publish", group: "Actions", label: "Publish a memory", icon: Plus, run: () => { close(); window.dispatchEvent(new Event("openPublishModal")); } },
        ...PAGES.map((page) => ({ key: page.href, group: "Go to", label: page.label, icon: page.icon, run: () => go(page.href) })),
      ];
    }
    const pageMatches = PAGES.filter((p) => `${p.label} ${p.keywords}`.toLowerCase().includes(q)).map((page) => ({
      key: page.href, group: "Pages", label: page.label, icon: page.icon, run: () => go(page.href),
    }));
    // Only show server results that belong to the current query (avoids flashing stale matches).
    const live = results.query === q ? results : { people: [], memories: [], albums: [] };
    const people = live.people.map((person) => ({
      key: `person-${person.id || person.email}`,
      group: "People",
      label: person.name || person.displayName || "Member",
      hint: person.role || person.profession || person.location || "",
      avatar: normalizeMediaUrl(person.avatar || person.photoURL) || "/placeholders/avatar.svg",
      run: () => (person.id ? go(`/people/${person.id}`) : null),
    }));
    const memories = live.memories.map((memory) => ({
      key: `memory-${memory.id}`,
      group: "Memories",
      label: memory.title || "Untitled memory",
      hint: memory.description || "",
      emoji: TYPE_ICON[String(memory.type || "").toLowerCase()],
      icon: BookOpen,
      run: () => go(`/memories?memoryId=${encodeURIComponent(memory.id)}`),
    }));
    const albums = live.albums.map((album) => ({
      key: `album-${album.id}`,
      group: "Albums",
      label: album.title || "Album",
      hint: album.subtitle || "",
      icon: ImageIcon,
      run: () => go(`/albums/${album.id}`),
    }));
    return [
      ...people,
      ...memories,
      ...albums,
      ...pageMatches,
      { key: "search-all", group: "Search", label: `Search everything for “${query.trim()}”`, icon: Search, run: () => go(`/search?query=${encodeURIComponent(query.trim())}`) },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, results]);

  // Keep the highlighted row visible.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const onInputKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      items[activeIndex]?.run();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  if (!open || typeof document === "undefined") return null;

  let lastGroup = null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-start justify-center bg-ink-950/45 backdrop-blur-sm animate-fade-in sm:px-4 sm:pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-[var(--shadow-lg)] animate-scale-up sm:h-auto sm:max-h-[70vh] sm:max-w-[640px] sm:rounded-[22px] sm:border sm:border-ink-900/[0.08]"
      >
        {/* Search field */}
        <div className="flex items-center gap-3 border-b border-ink-900/[0.06] px-4 sm:px-5">
          <Search size={18} className="shrink-0 text-ink-500" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Search memories, people, albums or pages…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={items[activeIndex] ? `cp-item-${activeIndex}` : undefined}
            className="h-14 w-full min-w-0 bg-transparent text-[16px] text-ink-900 placeholder:text-ink-400 focus:outline-none"
          />
          {isSearching && <Loader2 size={16} className="shrink-0 animate-spin text-brand-500" aria-hidden="true" />}
          <button
            type="button"
            onClick={close}
            aria-label="Close search"
            className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-900/[0.05] hover:text-ink-900"
          >
            <X size={18} />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} id="command-palette-list" role="listbox" className="flex-1 overflow-y-auto p-2">
          {items.map((item, index) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            const active = index === activeIndex;
            const Icon = item.icon;
            return (
              <div key={item.key}>
                {showGroup && (
                  <p className="px-3 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">{item.group}</p>
                )}
                <button
                  type="button"
                  id={`cp-item-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={active}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => item.run()}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    active ? "bg-brand-50 text-ink-900" : "text-ink-700"
                  )}
                >
                  {item.avatar ? (
                    <img src={item.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-white text-brand-500" : "bg-ink-50 text-ink-500")}>
                      {item.emoji ? <span className="text-[15px]" aria-hidden="true">{item.emoji}</span> : Icon && <Icon size={16} />}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{item.label}</span>
                    {item.hint && <span className="block truncate text-[12.5px] text-ink-500">{item.hint}</span>}
                  </span>
                  {active ? (
                    <CornerDownLeft size={15} className="shrink-0 text-brand-500" aria-hidden="true" />
                  ) : (
                    <ArrowRight size={15} className="shrink-0 text-ink-300" aria-hidden="true" />
                  )}
                </button>
              </div>
            );
          })}

          {query.trim() && !isSearching && items.length <= 1 && (
            <p className="px-3 py-6 text-center text-[14px] text-ink-500">No direct matches — press Enter to search everything.</p>
          )}
        </div>

        {/* Keyboard hints (laptop) */}
        <div className="hidden items-center gap-4 border-t border-ink-900/[0.06] bg-ink-50/60 px-5 py-2.5 text-[12px] text-ink-500 sm:flex">
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> to move</span>
          <span><Kbd>Enter</Kbd> to open</span>
          <span><Kbd>Esc</Kbd> to close</span>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Kbd({ children }) {
  return (
    <kbd className="rounded-md border border-ink-900/[0.12] bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-ink-600">
      {children}
    </kbd>
  );
}
