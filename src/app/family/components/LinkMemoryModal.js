"use client";

import useEscapeKey from "@/hooks/useEscapeKey";

import { useState, useEffect } from "react";
import Link from "next/link";
import { X, Link2, Check, FolderHeart, Image as ImageIcon, Mic, FileText, Film, Plus } from "lucide-react";
import { getMemoriesFromBackend, linkMemoryToFamilyCircle, addMemoryToAlbumOnBackend } from "@/services/backend";

export default function LinkMemoryModal({ isOpen, onClose, familyCircleId, albumId, onLinkSuccess }) {
  useEscapeKey(isOpen, onClose);

  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [linkingId, setLinkingId] = useState(null);
  const [linkedIds, setLinkedIds] = useState(new Set());
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      loadUserMemories();
    }
  }, [isOpen, familyCircleId, albumId]);

  async function loadUserMemories() {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("spokenOdysseyToken") || localStorage.getItem("token");
      if (token) {
        const res = await getMemoriesFromBackend(token);
        const list = Array.isArray(res) ? res : res?.data || [];
        setMemories(list.filter((m) => m.status !== "draft"));
      }
    } catch (err) {
      console.error("Failed to load user memories for linking:", err);
      setError("Could not load your memories. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLink(memoryId) {
    setLinkingId(memoryId);
    try {
      const token = localStorage.getItem("spokenOdysseyToken") || localStorage.getItem("token");
      if (token) {
        if (albumId) {
          await addMemoryToAlbumOnBackend(token, albumId, memoryId);
        }
        if (familyCircleId) {
          await linkMemoryToFamilyCircle(token, familyCircleId, memoryId).catch(() => null);
        }
        setLinkedIds((prev) => new Set(prev).add(memoryId));
        if (onLinkSuccess) onLinkSuccess(memoryId);
      }
    } catch (err) {
      console.error("Link memory error:", err);
      setError(err?.message || "Failed to link memory");
    } finally {
      setLinkingId(null);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start overflow-y-auto justify-center p-4 bg-ink-950/55 backdrop-blur-sm animate-fade-in">
      <div className="my-auto relative w-full max-w-xl bg-white border border-ink-200/70 rounded-[24px] shadow-2xl p-6 md:p-8 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-ink-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center font-semibold">
              <Link2 size={20} />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-ink-900 leading-tight">
                {albumId ? "Contribute Memory to Family Album" : "Link Memory to Family Space"}
              </h2>
              <p className="text-xs font-medium text-ink-500">
                Share a memory without changing its original ownership.
              </p>
            </div>
          </div>
          <button aria-label="Close"
            onClick={onClose}
            className="h-10 w-10 rounded-full bg-ink-100 text-ink-500 hover:text-ink-900 flex items-center justify-center transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Prominent Action Banner to Create New Memory directly */}
        <div className="my-3 p-3.5 bg-gradient-to-r from-brand-50 to-brand-50/80 border border-ink-200/80 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-brand-500 text-white flex items-center justify-center font-semibold shrink-0 shadow-xs">
              <Plus size={18} />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-ink-900 truncate">Want to share something new?</h4>
              <p className="text-[11px] text-ink-500 truncate">Record a voice story or note directly into this Family Album.</p>
            </div>
          </div>
          <button
            onClick={() => {
              onClose();
              window.dispatchEvent(new CustomEvent("openPublishModal", { detail: { albumId, visibility: "Family" } }));
            }}
            className="px-3.5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-full text-xs font-semibold transition shadow-xs flex items-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
          >
            <Plus size={14} />
            <span>Create New Memory</span>
          </button>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto py-2 space-y-3">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm font-medium text-ink-500">
              Loading your published memories...
            </div>
          ) : memories.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center justify-center">
              <FolderHeart size={32} className="text-brand-500 mb-2" />
              <p className="text-sm font-semibold text-ink-700">
                No memories available to link
              </p>
              <p className="text-xs text-ink-500 max-w-xs mt-1">
                Create and publish a memory in your Personal Odyssey first, or click + Record Story above!
              </p>
            </div>
          ) : (
            memories.map((mem) => {
              const isLinked = linkedIds.has(mem.id);
              const isLinking = linkingId === mem.id;

              let FormatIcon = FileText;
              if (mem.type === "Voice") FormatIcon = Mic;
              if (mem.type === "Photo") FormatIcon = ImageIcon;
              if (mem.type === "Video") FormatIcon = Film;

              return (
                <div
                  key={mem.id}
                  className="flex items-center justify-between p-4 bg-ink-50/80 border border-ink-200/60 rounded-[16px] hover:border-brand-500/40 transition"
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div className="w-10 h-10 rounded-xl bg-white border border-ink-200 flex items-center justify-center shrink-0 text-brand-500">
                      <FormatIcon size={18} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm text-ink-900 truncate">
                        {mem.title || "Untitled Memory"}
                      </h4>
                      <p className="text-xs text-ink-500 truncate">
                        {mem.occurredAt
                          ? new Date(mem.occurredAt).toLocaleDateString()
                          : "Recent"} • {mem.type || "Text"}
                      </p>
                    </div>
                  </div>

                  <button
                    disabled={isLinked || isLinking}
                    onClick={() => handleLink(mem.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      isLinked
                        ? "bg-emerald-100 text-emerald-700 border border-emerald-300"
                        : "bg-brand-500 hover:bg-brand-600 text-white shadow-md active:scale-95"
                    }`}
                  >
                    {isLinked ? (
                      <>
                        <Check size={14} /> Linked
                      </>
                    ) : isLinking ? (
                      "Linking..."
                    ) : (
                      <>
                        <Link2 size={14} /> Add to Album
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-ink-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-ink-100 text-ink-700 hover:bg-ink-200 rounded-full text-xs font-semibold transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
