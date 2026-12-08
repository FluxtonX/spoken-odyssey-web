"use client";

import { showToastMessage } from "@/components/ui/Toast";

import { useState, useEffect } from "react";
import Link from "next/link";
import WavesBackground from "@/components/layout/WavesBackground";
import { 
  Check, 
  Settings, 
  X, 
  ChevronRight, 
  CheckCircle2,
  Loader2,
  Bell
} from "lucide-react";
import { motion } from "framer-motion";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { useAuth } from "@/context/AuthProvider";
import { ListSkeleton } from "@/components/ui/Skeleton";
import Tabs from "@/components/ui/Tabs";
import EmptyState from "@/components/ui/EmptyState";
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getNotificationPreferencesOnBackend,
  updateNotificationPreferencesOnBackend
} from "@/services/backend";

const NOTIFICATION_ICONS = {
  FOLLOW: { bg: "bg-brand-500 text-white", initials: "👤" },
  MEMORY_LIKE: { bg: "bg-rose-500 text-white", initials: "❤️" },
  MEMORY_COMMENT: { bg: "bg-teal-500 text-white", initials: "💬" },
  COMMENT_REPLY: { bg: "bg-brand-600 text-white", initials: "↩️" },
  COMMENT_REACTION: { bg: "bg-pink-500 text-white", initials: "❤️" },
  MEMORY_TAGGED: { bg: "bg-brand-600 text-white", initials: "🏷️" },
  MEMORY_SHARED: { bg: "bg-brand-500 text-white", initials: "📤" },
  NEW_USER_NEARBY: { bg: "bg-cyan-500 text-white", initials: "🌍" },
  FAMILY_INVITE_SENT: { bg: "bg-amber-500 text-white", initials: "💌" },
  FAMILY_INVITE_ACCEPTED: { bg: "bg-brand-500 text-white", initials: "🤝" },
  FAMILY_INVITE_APPROVED: { bg: "bg-emerald-500 text-white", initials: "✅" },
  FAMILY_INVITE_DECLINED: { bg: "bg-red-500 text-white", initials: "🚫" },
  FAMILY_MEMBER_CONNECTED: { bg: "bg-emerald-600 text-white", initials: "🏡" },
  FAMILY_MEMORY_SHARED: { bg: "bg-purple-500 text-white", initials: "📖" },
  SYSTEM: { bg: "bg-ink-700 text-white", initials: "⚙" },
  BILLING: { bg: "bg-purple-600 text-white", initials: "💳" },
  AI_SUMMARY: { bg: "bg-gradient-to-r from-brand-500 to-brand-400 text-white", initials: "✨" },
  SECURITY: { bg: "bg-amber-600 text-white", initials: "🔒" },
  SECURITY_NEW_DEVICE: { bg: "bg-brand-600 text-white", initials: "💻" },
  SECURITY_TOTP_ENABLED: { bg: "bg-brand-500 text-white", initials: "📱" },
  SECURITY_PASSKEY_ADDED: { bg: "bg-emerald-600 text-white", initials: "🔑" },
  SECURITY_2FA_DISABLED: { bg: "bg-red-600 text-white", initials: "🛡️" },
  DEFAULT: { bg: "bg-brand-500 text-white", initials: "🔔" }
};

const INITIAL_PREFERENCES = [
  {
    group: "SOCIAL",
    items: [
      { id: "p1", title: "New followers", description: "When someone follows your public profile", enabled: true },
      { id: "p2", title: "Comments", description: "When someone comments on your memory", enabled: true },
      { id: "p3", title: "Reactions", description: "When someone reacts to your story", enabled: true },
      { id: "p4", title: "Shares", description: "When someone shares your memory", enabled: false }
    ]
  },
  {
    group: "FAMILY",
    items: [
      { id: "p5", title: "Invitations", description: "Family circle invitations accepted or declined", enabled: true },
      { id: "p6", title: "Family shares", description: "When a family member shares memories", enabled: true },
      { id: "p7", title: "Legacy updates", description: "Changes to legacy access and settings", enabled: true }
    ]
  },
  {
    group: "SYSTEM",
    items: [
      { id: "p8", title: "AI Insights", description: "New AI summaries and life reflections", enabled: true },
      { id: "p9", title: "Storage alerts", description: "When storage is nearly full", enabled: true },
      { id: "p10", title: "Billing", description: "Subscription and payment updates", enabled: true },
      { id: "p11", title: "Security alerts", description: "New logins and password changes", enabled: true }
    ]
  }
];

export default function NotificationsPage() {
  const { getToken, isAuthenticated } = useAuth();
  const [activeFilter, setActiveFilter] = useState("All");
  const [notificationsList, setNotificationsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [preferences, setPreferences] = useState(INITIAL_PREFERENCES);
  // In-page messages now go to the shared toast system; the old banner below no longer renders.
  const toastMessage = null;
  const setToastMessage = showToastMessage;

  const loadPreferences = async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const prefs = await getNotificationPreferencesOnBackend(token);
      if (prefs) {
        setPreferences([
          {
            group: "SOCIAL",
            items: [
              { id: "p1", title: "New followers", description: "When someone follows your public profile", enabled: prefs.followerActivity !== false },
              { id: "p2", title: "Comments", description: "When someone comments on your memory", enabled: prefs.memoryInteractions !== false },
              { id: "p3", title: "Reactions", description: "When someone reacts to your story", enabled: prefs.memoryInteractions !== false },
              { id: "p4", title: "Shares", description: "When someone shares your memory", enabled: prefs.memoryInteractions !== false }
            ]
          },
          {
            group: "FAMILY",
            items: [
              { id: "p5", title: "Invitations", description: "Family circle invitations accepted or declined", enabled: prefs.familyActivity !== false },
              { id: "p6", title: "Family shares", description: "When a family member shares memories", enabled: prefs.familyActivity !== false },
              { id: "p7", title: "Legacy updates", description: "Changes to legacy access and settings", enabled: prefs.legacyAlerts !== false }
            ]
          },
          {
            group: "SYSTEM",
            items: [
              { id: "p8", title: "AI Insights", description: "New AI summaries and life reflections", enabled: prefs.aiInsights !== false },
              { id: "p9", title: "Storage alerts", description: "When storage is nearly full", enabled: true },
              { id: "p10", title: "Billing", description: "Subscription and payment updates", enabled: true },
              { id: "p11", title: "Security alerts", description: "New logins and password changes", enabled: prefs.securityAlerts !== false }
            ]
          }
        ]);
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadNotifications();
      loadUnreadCount();
      loadPreferences();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const loadNotifications = async () => {
    try {
      const token = await getToken();
      const data = await getNotifications(token, { limit: 50 });
      setNotificationsList(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      setNotificationsList([]);
    } finally {
      setLoading(false);
    }
  };

  const loadUnreadCount = async () => {
    try {
      const token = await getToken();
      const data = await getUnreadNotificationCount(token);
      setUnreadCount(data?.count || 0);
    } catch (error) {
      console.error("Failed to load unread count:", error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const token = await getToken();
      await markAllNotificationsAsRead(token);
      setNotificationsList(notificationsList.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
      setToastMessage("All notifications marked as read!");
      setTimeout(() => setToastMessage(""), 3000);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      const token = await getToken();
      await markNotificationAsRead(token, notificationId);
      setNotificationsList(notificationsList.map(n => 
        n.id === notificationId ? { ...n, isRead: true } : n
      ));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const handleDelete = async (notificationId) => {
    try {
      const token = await getToken();
      await deleteNotification(token, notificationId);
      setNotificationsList(notificationsList.filter(n => n.id !== notificationId));
      setToastMessage("Notification deleted!");
      setTimeout(() => setToastMessage(""), 3000);
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  const togglePreference = (groupId, itemId) => {
    setPreferences(preferences.map(cat => {
      if (cat.group !== groupId) return cat;
      return {
        ...cat,
        items: cat.items.map(item => item.id === itemId ? { ...item, enabled: !item.enabled } : item)
      };
    }));
  };

  const handleSavePreferences = async () => {
    try {
      const token = await getToken();
      if (token) {
        const flatItems = preferences.flatMap(cat => cat.items);
        const followerItem = flatItems.find(i => i.id === "p1");
        const familyItem = flatItems.find(i => i.id === "p5") || flatItems.find(i => i.id === "p6");
        const commentsItem = flatItems.find(i => i.id === "p2") || flatItems.find(i => i.id === "p3");
        const securityItem = flatItems.find(i => i.id === "p11");

        const updates = {};
        if (followerItem) updates.followerActivity = followerItem.enabled;
        if (familyItem) updates.familyActivity = familyItem.enabled;
        if (commentsItem) updates.memoryInteractions = commentsItem.enabled;
        if (securityItem) updates.securityAlerts = securityItem.enabled;

        await updateNotificationPreferencesOnBackend(token, updates);
        await loadPreferences();
        loadNotifications();
      }
    } catch (err) {
      console.warn("Failed to update preferences:", err);
    }
    setIsPreferencesOpen(false);
    setToastMessage("Notification preferences saved successfully!");
    setTimeout(() => setToastMessage(""), 3000);
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}min ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const getNotificationIcon = (type) => {
    return NOTIFICATION_ICONS[type] || NOTIFICATION_ICONS.DEFAULT;
  };

  // Filter list
  const filteredNotifications = notificationsList.filter(n => {
    if (activeFilter === "All") return true;
    if (activeFilter === "Unread") return !n.isRead;
    const nType = String(n.type || "").toUpperCase();
    if (activeFilter === "Security") {
      return nType.startsWith("SECURITY");
    }
    if (activeFilter === "Family") {
      return nType.startsWith("FAMILY");
    }
    if (activeFilter === "Social") {
      return nType.startsWith("MEMORY") || nType === "FOLLOW" || nType === "NEW_USER_NEARBY";
    }
    if (activeFilter === "System") {
      return nType.startsWith("SYSTEM") || nType.startsWith("BILLING") || nType === "AI_SUMMARY" || nType.startsWith("SECURITY");
    }
    return true;
  });

  if (loading) {
    return (
      <WavesBackground>
        <ListSkeleton rows={6} />
      </WavesBackground>
    );
  }

  return (
    <WavesBackground>
      <motion.div 
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className="relative w-full"
      >

        <div className="w-full">
          
          {/* Header section */}
          <motion.div variants={fadeInUp} className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink-900 sm:text-[36px]">
                  Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-500 px-2 text-[13px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-500">
                Updates from your memories, family, and platform
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
                className="bg-white/80 border border-ink-200/70 text-ink-800 px-4 py-2.5 rounded-full font-semibold text-xs transition-all shadow-xs hover:bg-brand-50 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check size={16} strokeWidth={2.5} />
                <span>Mark all read</span>
              </button>

              <button 
                onClick={() => setIsPreferencesOpen(true)}
                className="bg-white/80 border border-ink-200/70 text-ink-800 p-2.5 rounded-full transition-all shadow-xs hover:bg-brand-50 flex items-center justify-center cursor-pointer"
                title="Notification Settings"
              >
                <Settings size={18} />
              </button>
            </div>
          </motion.div>

          {/* Filter Tab Bar */}
          <motion.div variants={fadeInUp} className="sticky-toolbar mb-6">
            <Tabs
              ariaLabel="Notification filters"
              value={activeFilter}
              onChange={setActiveFilter}
              items={[
                { id: "All", label: "All" },
                { id: "Unread", label: "Unread", badge: unreadCount },
                { id: "Security", label: "Security" },
                { id: "Family", label: "Family" },
                { id: "Social", label: "Social" },
                { id: "System", label: "System" },
              ]}
            />
          </motion.div>

          {/* Notification List */}
          <motion.div variants={staggerContainer} initial="hidden" animate="show" className="max-w-5xl space-y-3">
            {filteredNotifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={activeFilter === "All" ? "You're all caught up" : `No ${activeFilter.toLowerCase()} notifications`}
                description="New activity from your memories, family and account will appear here."
              />
            ) : (
              filteredNotifications.map((notif) => {
                const iconConfig = getNotificationIcon(notif.type);
                return (
                  <motion.div 
                    key={notif.id}
                    variants={fadeInUp}
                    className={`figma-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200 hover:shadow-md relative overflow-hidden ${
                      !notif.isRead ? "ring-1 ring-brand-500/30 bg-white/90" : ""
                    }`}
                    onClick={() => !notif.isRead && handleMarkAsRead(notif.id)}
                  >
                    <div className="flex items-start gap-4">
                      {/* Unread dot */}
                      <div className="pt-3 shrink-0 w-2">
                        {!notif.isRead && (
                          <span className="block w-2 h-2 rounded-full bg-red-500 shadow-xs" />
                        )}
                      </div>

                      {/* Avatar Icon */}
                      <div className={`w-11 h-11 rounded-full ${iconConfig.bg} font-semibold text-sm flex items-center justify-center shrink-0 shadow-sm border border-white/50`}>
                        {iconConfig.initials}
                      </div>

                      {/* Notification Info */}
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-[15px] text-ink-900 leading-tight">
                          {notif.title}
                        </h3>
                        {notif.message && (
                          <p className="text-[13px] font-medium text-ink-600 mt-1 leading-relaxed">
                            {notif.message}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-[11px] font-medium text-ink-500">
                            {formatTime(notif.createdAt)}
                          </span>
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!notif.isRead) handleMarkAsRead(notif.id);
                              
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
                                window.location.href = `/people/${followerId}`;
                                return;
                              }

                              if (isMemoryNotif && memoryId) {
                                window.dispatchEvent(new CustomEvent("openMemoryView", { detail: { id: memoryId, memoryId } }));
                                window.location.href = `/memories?memoryId=${memoryId}`;
                                return;
                              }

                              if (notif.actionUrl) {
                                window.location.href = notif.actionUrl;
                              }
                            }}
                            className="text-[12px] font-semibold text-brand-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer bg-transparent border-0 p-0"
                          >
                            <span>View</span>
                            <ChevronRight size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    {/* Delete button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(notif.id);
                      }}
                      className="text-ink-500 hover:text-red-500 transition-colors cursor-pointer p-1 rounded-full hover:bg-ink-100"
                      title="Delete notification"
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                );
              })
            )}
          </motion.div>

        </div>
      </motion.div>

      {/* Notification Preferences Settings Modal */}
      {isPreferencesOpen && (
        <div className="fixed inset-0 z-50 flex items-start overflow-y-auto justify-center p-4 bg-ink-950/55 backdrop-blur-sm animate-fade-in text-left">
          <div className="my-auto bg-white border border-ink-200 rounded-[28px] w-full max-w-md p-6 shadow-2xl relative max-h-[85vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-ink-100 shrink-0">
              <h3 className="font-semibold text-lg text-ink-900">Notification Preferences</h3>
              <button aria-label="Close" 
                onClick={() => setIsPreferencesOpen(false)}
                className="text-ink-500 hover:text-ink-700 transition-colors cursor-pointer p-1 rounded-full hover:bg-ink-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* Categorized Preferences List */}
            <div className="overflow-y-auto py-4 space-y-6 flex-1 pr-1 custom-scrollbar">
              {preferences.map((cat) => (
                <div key={cat.group} className="space-y-3">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                    {cat.group}
                  </h4>
                  <div className="space-y-3">
                    {cat.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-ink-50/60 border border-ink-100">
                        <div>
                          <p className="text-xs font-semibold text-ink-900">{item.title}</p>
                          <p className="text-[11px] font-medium text-ink-500 mt-0.5">{item.description}</p>
                        </div>

                        {/* Custom Toggle Switch */}
                        <button 
                          onClick={() => togglePreference(cat.group, item.id)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer shrink-0 ${
                            item.enabled ? "bg-brand-500" : "bg-ink-200"
                          }`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            item.enabled ? "translate-x-6 shadow-sm" : "translate-x-1"
                          }`} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Footer Button */}
            <div className="pt-4 border-t border-ink-100 shrink-0">
              <button
                type="button"
                onClick={handleSavePreferences}
                className="w-full py-3.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-full shadow-md transition-all active:scale-95 cursor-pointer text-sm"
              >
                Save Preferences
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-500 text-white p-4 text-xs font-semibold shadow-xl animate-fade-in">
          <CheckCircle2 size={16} strokeWidth={3} />
          <span>{toastMessage}</span>
        </div>
      )}
    </WavesBackground>
  );
}
