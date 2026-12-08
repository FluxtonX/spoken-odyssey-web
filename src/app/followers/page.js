"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, UserCheck, UserPlus, Users, ArrowUpRight, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import UserAvatar from "@/components/ui/UserAvatar";
import {
  getFollowers,
  getFollowing,
  followUser,
  unfollowUser,
  getSuggestedPeople,
  getBackendErrorMessage
} from "@/services/backend";
import { toast } from "@/components/ui/Toast";
import { ListSkeleton } from "@/components/ui/Skeleton";
import Tabs from "@/components/ui/Tabs";

export default function FollowersPage() {
  const { firebaseUser, isAuthenticated, loading: authLoading, getToken} = useAuth();
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [actioningId, setActioningId] = useState("");
  const [activeTab, setActiveTab] = useState("followers"); // "followers" or "following"

  const loadData = async () => {
    if (!firebaseUser) return;
    setIsLoading(true);
    setErrorMsg("");
    try {
      const token = await getToken();
      const [followersList, followingList, suggestionsList] = await Promise.all([
        getFollowers(token),
        getFollowing(token),
        getSuggestedPeople(token)
      ]);
      setFollowers(followersList || []);
      setFollowing(followingList || []);
      setSuggestions(suggestionsList || []);
    } catch (err) {
      console.error("Failed to load followers/following lists:", err);
      setErrorMsg(getBackendErrorMessage(err) || "Failed to load social network data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      loadData();
    } else if (!authLoading) {
      setIsLoading(false);
    }
  }, [firebaseUser, authLoading]);

  const followingIds = following.map(u => u.id);
  const isFollowing = (userId) => followingIds.includes(userId);

  const handleToggleFollow = async (targetUid) => {
    if (!firebaseUser) return;
    setActioningId(targetUid);
    try {
      const token = await getToken();
      if (isFollowing(targetUid)) {
        await unfollowUser(token, targetUid);
      } else {
        await followUser(token, targetUid);
      }
      // Refresh lists
      const [followersList, followingList, suggestionsList] = await Promise.all([
        getFollowers(token),
        getFollowing(token),
        getSuggestedPeople(token)
      ]);
      setFollowers(followersList || []);
      setFollowing(followingList || []);
      setSuggestions(suggestionsList || []);
    } catch (err) {
      console.error(err);
      toast.error(getBackendErrorMessage(err) || "Failed to update follow relationship.");
    } finally {
      setActioningId("");
    }
  };

  if (authLoading || isLoading) {
    return (
      <ListSkeleton rows={6} />
    );
  }

  if (errorMsg) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-rose-500 border border-rose-100 rounded-2xl bg-rose-50/20 max-w-lg mx-auto p-8 text-center">
        <AlertCircle size={32} />
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="text-sm font-semibold">{errorMsg}</p>
        <button onClick={loadData} className="mt-3 px-6 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white font-semibold text-xs transition">Retry</button>
      </div>
    );
  }

  if (!isAuthenticated || !firebaseUser) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-ink-500">
        <Users size={40} className="text-ink-300" />
        <h2 className="text-lg font-semibold">Access Denied</h2>
        <p className="text-xs font-semibold text-center max-w-xs">Please sign in to view your followers and following network.</p>
        <Link href="/login" className="mt-3 px-6 py-2.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white font-semibold text-xs transition active:scale-95">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="w-full pb-24 animation-fade-in">
      {/* Header */}
      <header className="mb-6 flex items-start gap-4">
        <Link
          href="/discover"
          className="mt-1 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-sm transition active:scale-95"
          aria-label="Back to feed"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <p className="eyebrow mb-2">Connections</p>
          <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-ink-900 sm:text-[36px]">Followers</h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-500">Manage connections and discover family storytellers.</p>
        </div>
      </header>

      {/* Elegant Tab Switcher */}
      <Tabs
        className="mt-6"
        ariaLabel="Connections"
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { id: "followers", label: `Followers · ${followers.length}` },
          { id: "following", label: `Following · ${following.length}` },
        ]}
      />

      {/* Followers Tab List */}
      {activeTab === "followers" && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-[var(--ink)] mb-4 flex items-center gap-2">
            <span>Recent Followers</span>
            <span className="text-xs bg-ink-100 text-ink-600 rounded-full px-2.5 py-0.5 font-semibold">
              {followers.length}
            </span>
          </h2>
          {followers.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {followers.map((follower) => {
                const followingBack = isFollowing(follower.id);
                const isProcessing = actioningId === follower.id;
                return (
                  <div key={follower.id} className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm hover:border-[var(--brand)]/45 transition">
                    <div className="flex items-start gap-3 min-w-0 mb-4">
                      <UserAvatar src={follower.avatar} alt={follower.name} isActive={follower.isActive} size="lg" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[var(--ink)]">{follower.name}</span>
                          <span className="shrink-0 text-[11px] bg-[var(--brand-soft)] text-[var(--brand)] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide">
                            Follows
                          </span>
                        </div>
                        <p className="truncate text-xs font-semibold text-ink-500">{follower.role || "Contributor"}</p>
                        <p className="truncate text-[11px] font-medium text-ink-500">{follower.location || "Earth"}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleFollow(follower.id)}
                      disabled={isProcessing}
                      className={`w-full py-2.5 rounded-lg text-xs font-semibold transition active:scale-95 flex items-center justify-center gap-1.5 border ${
                        followingBack
                          ? "bg-ink-100 hover:bg-ink-200 text-ink-800 border-ink-200"
                          : "bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white border-transparent"
                      }`}
                    >
                      {isProcessing ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : followingBack ? (
                        <>
                          <UserCheck size={13} />
                          Following
                        </>
                      ) : (
                        <>
                          <UserPlus size={13} />
                          Follow Back
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm">
              <p className="text-sm font-semibold text-ink-500">No followers yet. Share your stories to build connections!</p>
            </div>
          )}
        </section>
      )}

      {/* Following Tab List */}
      {activeTab === "following" && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-[var(--ink)] mb-4 flex items-center gap-2">
            <span>People You Follow</span>
            <span className="text-xs bg-ink-100 text-ink-600 rounded-full px-2.5 py-0.5 font-semibold">
              {following.length}
            </span>
          </h2>
          {following.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {following.map((followedUser) => {
                const isProcessing = actioningId === followedUser.id;
                return (
                  <div key={followedUser.id} className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm hover:border-[var(--brand)]/45 transition">
                    <div className="flex items-start gap-3 min-w-0 mb-4">
                      <UserAvatar src={followedUser.avatar} alt={followedUser.name} isActive={followedUser.isActive} size="lg" />
                      <div className="min-w-0">
                        <span className="truncate text-sm font-semibold text-[var(--ink)]">{followedUser.name}</span>
                        <p className="truncate text-xs font-semibold text-ink-500">{followedUser.role || "Contributor"}</p>
                        <p className="truncate text-[11px] font-medium text-ink-500">{followedUser.location || "Earth"}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleFollow(followedUser.id)}
                      disabled={isProcessing}
                      className="w-full py-2.5 rounded-lg text-xs font-semibold transition active:scale-95 flex items-center justify-center gap-1.5 border bg-ink-100 hover:bg-ink-200 text-ink-800 border-ink-200"
                    >
                      {isProcessing ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <>
                          <UserCheck size={13} />
                          Following
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm">
              <p className="text-sm font-semibold text-ink-500">You aren't following anyone yet. Discover people to read their public memories!</p>
            </div>
          )}
        </section>
      )}

      {/* Suggested to Follow */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--ink)] mb-4">Suggested for You</h2>
        {suggestions.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {suggestions.map((person) => {
              const followingPerson = isFollowing(person.id);
              const isProcessing = actioningId === person.id;
              return (
                <div key={person.id} className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm hover:border-[var(--brand)]/45 transition">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar src={person.avatar} alt={person.name} isActive={person.isActive} size="lg" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ink)]">{person.name}</p>
                        <p className="truncate text-xs font-semibold text-ink-500">{person.role || "Contributor"}</p>
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-xs text-ink-500 font-medium line-clamp-2 leading-relaxed mb-4">
                    {person.bio || "No biography details shared yet."}
                  </p>

                  <button
                    onClick={() => handleToggleFollow(person.id)}
                    disabled={isProcessing}
                    className={`w-full py-2.5 rounded-lg text-xs font-semibold transition active:scale-95 flex items-center justify-center gap-1.5 border ${
                      followingPerson
                        ? "bg-ink-100 hover:bg-ink-200 text-ink-800 border-ink-200"
                        : "bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white border-transparent shadow-sm"
                    }`}
                  >
                    {isProcessing ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : followingPerson ? (
                      <>
                        <UserCheck size={14} />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus size={14} />
                        Follow
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-sm">
            <p className="text-xs font-semibold text-ink-500">No suggestions available right now. Check back later!</p>
          </div>
        )}
      </section>
    </div>
  );
}
