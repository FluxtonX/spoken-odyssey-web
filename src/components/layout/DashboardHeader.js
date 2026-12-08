"use client";

import { Bell, ChevronRight, Menu, Search, Loader2, BookOpen, Image as ImageIcon, User, X, Sparkles, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";
import { getStoredUserProfile } from "@/data/userProfile";
import { 
  searchOnBackend, 
  normalizeMediaUrl,
  getBackendBaseUrl,
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead
} from "@/services/backend";
import { usePathname } from "next/navigation";
import { openCommandPalette } from "@/components/layout/CommandPalette";
import { openSidebarDrawer } from "@/components/navigation/NavBar";
import { io } from "socket.io-client";

const formatSearchDate = (dateString) => {
  if (!dateString) return "";
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    console.warn("Invalid date format:", dateString);
    return "";
  }
  
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  // Show relative time for recent dates
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  
  // Show formatted date for older dates
  return date.toLocaleDateString("en-US", { 
    month: "short", 
    day: "numeric", 
    year: "numeric" 
  });
};

// Page name shown in the top bar, matched by path prefix (most specific first).
const PAGE_TITLES = [
  ["/settings/security", "Security"], ["/settings", "Settings"], ["/family-historian", "AI Historian"],
  ["/family/albums", "Family album"], ["/family", "Family"], ["/memories/", "Memory"], ["/memories", "Odyssey"],
  ["/albums/", "Album"], ["/albums", "Albums"], ["/people/", "Profile"], ["/profile", "Profile"],
  ["/home", "Home"], ["/discover", "Discover"], ["/timeline", "Timeline"], ["/insights", "Insights"],
  ["/then-now", "Then & Now"], ["/notifications", "Notifications"], ["/followers", "Followers"],
  ["/search", "Search"], ["/subscription", "Subscription"], ["/support", "Support"], ["/record", "New memory"],
];

export default function DashboardHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const pageTitle = (PAGE_TITLES.find(([prefix]) => pathname?.startsWith(prefix)) || [null, "Spoken Odyssey"])[1];
  // The top bar only renders client-side (after auth loads), so reading navigator here is safe.
  const [shortcutLabel] = useState(() =>
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K"
  );
  const { profile, firebaseUser, logout, getToken, isAuthenticated } = useAuth();
  
  const [userProfile, setUserProfile] = useState(null);
  
  const displayName = profile?.displayName || profile?.name || firebaseUser?.displayName || userProfile?.name || "User";
  const displayEmail = profile?.email || firebaseUser?.email || "";
  const rawAvatar = profile?.avatarUrl || profile?.avatar || profile?.photoURL || profile?.image || userProfile?.avatar;
  const userAvatar = rawAvatar ? normalizeMediaUrl(rawAvatar) : `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=4A3AFF&color=fff`;
  
  // Dropdown States & Real Notifications Data
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);

  // Close dropdowns on click outside
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const seenSocketNotificationIdsRef = useRef(new Set());

  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setShowProfileMenu(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function loadProfile() {
      setUserProfile(getStoredUserProfile());
    }
    loadProfile();
    window.addEventListener("profileUpdated", loadProfile);
    return () => window.removeEventListener("profileUpdated", loadProfile);
  }, []);

  // Fetch real notifications and unread count from backend
  const fetchNotificationData = async () => {
    if (!isAuthenticated) return;
    try {
      const token = await getToken();
      if (!token) return;
      const [notifData, countData] = await Promise.all([
        getNotifications(token, { limit: 5 }),
        getUnreadNotificationCount(token)
      ]);
      const fetchedNotifications = Array.isArray(notifData) ? notifData : [];
      fetchedNotifications.forEach((notification) => {
        const id = notification?.id || notification?._id;
        if (id) seenSocketNotificationIdsRef.current.add(id);
      });
      setNotifications(fetchedNotifications);
      setUnreadCount(countData?.count || 0);
    } catch (err) {
      console.warn("Failed to fetch dashboard header notifications:", err.message);
    }
  };

  useEffect(() => {
    fetchNotificationData();
    const interval = setInterval(fetchNotificationData, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Real-Time Socket.io Connection (Instant Push Without Web Refresh)
  useEffect(() => {
    if (!isAuthenticated) return;
    const socket = io(getBackendBaseUrl() || "http://localhost:5001", {
      autoConnect: false,
      auth: (callback) => {
        getToken().then((token) => callback({ token })).catch(() => callback({}));
      },
      transports: ["websocket", "polling"],
    });
    socket.on("notification:new", (newNotif) => {
      const notificationId = newNotif?.id || newNotif?._id;
      if (notificationId && seenSocketNotificationIdsRef.current.has(notificationId)) return;
      if (notificationId) {
        seenSocketNotificationIdsRef.current.add(notificationId);
        if (seenSocketNotificationIdsRef.current.size > 100) {
          const oldestId = seenSocketNotificationIdsRef.current.values().next().value;
          seenSocketNotificationIdsRef.current.delete(oldestId);
        }
      }
      setNotifications((prev) => {
        if (notificationId && prev.some((notification) => (notification.id || notification._id) === notificationId)) return prev;
        return [newNotif, ...prev.slice(0, 4)];
      });
      setUnreadCount((prev) => prev + 1);
      setLiveToast(newNotif);
      setTimeout(() => setLiveToast((current) => (current?.id === newNotif.id ? null : current)), 6000);
    });
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, getToken]);

  const handleHeaderMarkAllRead = async () => {
    try {
      const token = await getToken();
      await markAllNotificationsAsRead(token);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.warn("Failed to mark all read:", err);
    }
  };

  const handleNotificationItemClick = async (notif) => {
    if (!notif.isRead) {
      try {
        const token = await getToken();
        await markNotificationAsRead(token, notif.id);
        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, isRead: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      } catch (_) {}
    }
    setShowNotifications(false);

    // Extract targets from notification metadata / actionUrl
    const followerId = notif.metadata?.followerId || notif.senderId;
    let memoryId = notif.metadata?.memoryId;
    if (!memoryId && notif.actionUrl && notif.actionUrl.includes("memoryId=")) {
      try {
        const urlObj = new URL(notif.actionUrl, "http://localhost");
        memoryId = urlObj.searchParams.get("memoryId");
      } catch (_) {}
    }

    const isFollowNotif = notif.type === "FOLLOW" || notif.actionUrl?.startsWith("/people/");
    const isMemoryNotif = !!memoryId || notif.actionUrl?.includes("memory") || notif.type?.startsWith("MEMORY") || notif.type?.startsWith("COMMENT");

    if (isFollowNotif && followerId) {
      router.push(`/people/${followerId}`);
      return;
    }

    if (isMemoryNotif && memoryId) {
      // Trigger openMemoryView modal custom event immediately
      window.dispatchEvent(new CustomEvent("openMemoryView", { detail: { id: memoryId, memoryId } }));
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/memories")) {
        router.push(`/memories?memoryId=${memoryId}`);
      }
      return;
    }

    if (notif.actionUrl) {
      try {
        const target = new URL(notif.actionUrl, window.location.origin);
        const targetUrl = `${target.pathname}${target.search}`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (target.pathname.startsWith("/support") && targetUrl === currentUrl) {
          window.dispatchEvent(new CustomEvent("support:refresh", { detail: { ticket: target.searchParams.get("ticket") } }));
        }
      } catch (_) {}
      router.push(notif.actionUrl);
    } else {
      router.push("/notifications");
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      router.replace("/auth");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <div className="flex h-16 w-full items-center justify-between gap-3">
      {/* Left: brand mark (phone) / menu button (tablet) + current page */}
      <div className="flex min-w-0 items-center gap-2.5 sm:max-w-[38%] sm:shrink-0 lg:max-w-none">
        <Link href="/home" className="shrink-0 md:hidden" aria-label="Spoken Odyssey home">
          <img src="/brand/odyssey-mark.png" alt="" className="h-8 w-8 object-contain" />
        </Link>
        <button
          type="button"
          onClick={openSidebarDrawer}
          aria-label="Open menu"
          className="-ml-2 hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-700 transition hover:bg-ink-900/[0.05] md:flex lg:hidden"
        >
          <Menu size={20} />
        </button>
        <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink-900 md:text-[16px]">{pageTitle}</p>
      </div>

      {/* Centre: quick search trigger (opens the ⌘K palette) */}
      <button
        type="button"
        onClick={openCommandPalette}
        className="group mx-auto hidden h-10 w-full max-w-md items-center gap-2.5 rounded-full border border-ink-900/[0.08] bg-white/80 pl-4 pr-2 text-left text-[14px] text-ink-500 shadow-[var(--shadow-xs)] transition hover:border-ink-900/15 hover:bg-white sm:flex"
      >
        <Search size={16} className="shrink-0 text-ink-500" aria-hidden="true" />
        <span className="flex-1 truncate">Search memories, people, albums…</span>
        <kbd className="hidden rounded-md border border-ink-900/[0.1] bg-ink-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-ink-500 lg:inline">{shortcutLabel}</kbd>
      </button>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Phone: search icon */}
        <button
          type="button"
          onClick={openCommandPalette}
          aria-label="Search"
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition hover:bg-ink-900/[0.05] sm:hidden"
        >
          <Search size={19} />
        </button>

      {/* Right Controls: Notifications & Profile */}
      <div className="flex items-center gap-3">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-ink-900/[0.08] bg-white shadow-[var(--shadow-xs)] transition hover:border-ink-900/15 hover:bg-ink-50 active:scale-95" 
            aria-label="Notifications"
          >
            <Bell size={18} strokeWidth={1.8} className="text-ink-700" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-semibold text-white ring-2 ring-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
          
          {showNotifications && (
            <div className="absolute right-0 z-50 mt-2.5 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden dropdown-menu animate-scale-up origin-top-right">
              <div className="p-4 border-b border-ink-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-ink-900 text-[15px]">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-500 text-white text-[11px] font-bold">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button 
                    onClick={handleHeaderMarkAllRead}
                    className="text-xs text-brand-500 font-bold hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-[320px] overflow-y-auto divide-y divide-ink-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs font-medium text-ink-500">
                    No recent notifications
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div 
                      key={notif.id} 
                      onClick={() => handleNotificationItemClick(notif)}
                      className={`flex gap-3 p-4 hover:bg-ink-50/80 transition cursor-pointer ${
                        !notif.isRead ? 'bg-brand-50/40' : ''
                      }`}
                    >
                      <div className="pt-1.5 shrink-0">
                        <div className={`h-2 w-2 rounded-full ${!notif.isRead ? 'bg-brand-500' : 'bg-transparent'}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[13px] leading-snug ${!notif.isRead ? 'text-ink-900 font-bold' : 'text-ink-700 font-medium'}`}>
                          {notif.title}
                        </p>
                        {notif.message && (
                          <p className="text-[11px] text-ink-500 truncate mt-0.5">
                            {notif.message}
                          </p>
                        )}
                        <p className="text-[11px] font-semibold text-ink-500 mt-1">
                          {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <Link 
                href="/notifications" 
                onClick={() => setShowNotifications(false)}
                className="block w-full py-3 text-center text-xs font-bold text-brand-500 hover:text-brand-600 hover:bg-brand-50/40 border-t border-ink-100 transition cursor-pointer"
              >
                View all notifications &rarr;
              </Link>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button 
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex h-11 items-center gap-2 rounded-full border border-ink-900/[0.08] bg-white py-1 pl-1 pr-2 shadow-[var(--shadow-xs)] transition hover:border-ink-900/15 hover:bg-ink-50 active:scale-95 sm:pr-3.5"
          >
            <img 
              src={userAvatar} 
              alt={displayName} 
              onError={(e) => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=4A3AFF&color=fff`;
              }}
              className="h-9 w-9 shrink-0 rounded-full object-cover" 
            />
            <span className="hidden max-w-[120px] truncate text-sm font-semibold text-ink-700 lg:block">{displayName}</span>
            <ChevronRight size={14} className="text-ink-500 rotate-90 ml-0.5" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 z-50 mt-2.5 w-60 overflow-hidden py-1.5 dropdown-menu animate-scale-up origin-top-right">
              <div className="px-4 py-3 border-b border-ink-100 flex items-center gap-3">
                <img 
                  src={userAvatar} 
                  alt={displayName} 
                  onError={(e) => {
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=4A3AFF&color=fff`;
                  }}
                  className="h-9 w-9 rounded-full object-cover border border-ink-200 shrink-0" 
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-ink-900 truncate leading-tight">{displayName}</p>
                  {displayEmail && <p className="text-xs text-ink-500 truncate mt-0.5">{displayEmail}</p>}
                </div>
              </div>
              <Link href="/profile" onClick={() => setShowProfileMenu(false)} className="flex items-center px-4 py-2.5 text-[14px] text-ink-700 hover:bg-ink-50 transition font-medium">View Profile</Link>
              <Link href="/settings" onClick={() => setShowProfileMenu(false)} className="flex items-center px-4 py-2.5 text-[14px] text-ink-700 hover:bg-ink-50 transition border-t border-ink-100 font-medium">Settings</Link>
              <Link href="/support" onClick={() => setShowProfileMenu(false)} className="flex items-center px-4 py-2.5 text-[14px] text-ink-700 hover:bg-ink-50 transition border-t border-ink-100 font-medium">Help</Link>
              <button onClick={handleSignOut} className="w-full text-left flex items-center px-4 py-2.5 text-[14px] text-red-500 hover:bg-red-50 transition border-t border-ink-100 font-medium cursor-pointer">Sign Out</button>
            </div>
          )}
        </div>
      </div>

      </div>

      {/* Floating Live Real-Time Toast Banner (Facebook-style) */}
      {liveToast && (
        <div 
          onClick={() => handleNotificationItemClick(liveToast)}
          className="fixed top-5 right-5 z-[60] flex items-center gap-3 p-4 bg-ink-950/95 text-white backdrop-blur-xl border border-white/10 rounded-2xl shadow-[var(--shadow-lg)] animate-fade-in max-w-sm cursor-pointer hover:bg-ink-900 transition-all active:scale-95"
        >
          <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
            <Sparkles size={18} className="text-white animate-pulse" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold text-xs text-brand-300 uppercase tracking-wider">{liveToast.title}</p>
              <span className="text-[11px] text-ink-500 font-semibold">Just now</span>
            </div>
            <p className="font-semibold text-xs text-white leading-snug mt-0.5 truncate">{liveToast.message}</p>
          </div>
          <button aria-label="Close" 
            onClick={(e) => {
              e.stopPropagation();
              setLiveToast(null);
            }}
            className="text-ink-500 hover:text-white transition p-1 rounded-full hover:bg-ink-800 shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

