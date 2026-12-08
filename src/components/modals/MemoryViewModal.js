"use client";

import { useState, useEffect, useMemo, useRef, Component } from "react";

class ModalErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidMount() {
    this.handleReset = () => {
      this.setState({ hasError: false });
    };
    window.addEventListener("openMemoryView", this.handleReset);
  }
  componentWillUnmount() {
    if (this.handleReset) {
      window.removeEventListener("openMemoryView", this.handleReset);
    }
  }
  componentDidCatch(error, info) {
    console.warn("MemoryViewModal error caught by boundary:", error, info);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}
import { 
  X, Mic, FileText, Image as ImageIcon, Calendar, Clock, Smile, Globe, Heart, 
  Bookmark, Share2, Download, Edit2, Trash2, Play, Pause, ChevronLeft, ChevronRight, 
  Sparkles, Lock, Users, Maximize2, Check, Loader2, Film, ThumbsUp, Laugh, Frown, Send, 
  AlertTriangle, MessageSquare, ChevronDown, ChevronUp, Reply, Copy, MessageCircle, 
  Mail, ExternalLink, MoreVertical, Gauge, CornerDownRight, Award, Plus,
  Glasses,
} from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/context/AuthProvider";
import VideoPlayer from "@/components/ui/VideoPlayer";
import VoicePlayer from "@/components/ui/VoicePlayer";
import TaggedMembersBadge from "@/components/ui/TaggedMembersBadge";
import { 
  normalizeMediaUrl, 
  getBackendBaseUrl,
  deleteMemoryOnBackend, 
  updateMemoryOnBackend, 
  reactToMemoryOnBackend, 
  getMemoryCommentsFromBackend, 
  addMemoryCommentOnBackend,
  reactToCommentOnBackend,
  shareMemoryOnBackend,
  getMemoryDetailsFromBackend,
  addMemoryStoryLayer,
  getMemoryStoryLayers
} from "@/services/backend";
import { io } from "socket.io-client";
import { toast } from "@/components/ui/Toast";

// Facebook-style Emojis mapping
const REACTION_EMOJIS = [
  { id: "heart", label: "Love", emoji: "❤️", icon: Heart, color: "text-pink-500", bg: "bg-pink-50 text-pink-600" },
  { id: "like", label: "Like", emoji: "👍", icon: ThumbsUp, color: "text-brand-500", bg: "bg-brand-50 text-brand-600" },
  { id: "care", label: "Care", emoji: "🙏", icon: Sparkles, color: "text-purple-500", bg: "bg-purple-50 text-purple-600" },
  { id: "haha", label: "Haha", emoji: "😂", icon: Laugh, color: "text-amber-500", bg: "bg-amber-50 text-amber-600" },
  { id: "wow", label: "Wow", emoji: "😮", icon: Sparkles, color: "text-amber-400", bg: "bg-amber-50 text-amber-600" },
  { id: "angry", label: "Angry", emoji: "😡", icon: Frown, color: "text-rose-500", bg: "bg-rose-50 text-rose-600" },
];

// Footer action buttons: 40px touch targets, icon-only on phones, labelled from tablet up.
const FOOTER_ACTION =
  "flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full border border-ink-200 px-3 text-[13px] font-semibold text-ink-700 shadow-xs transition-all hover:border-ink-300 hover:bg-ink-50 active:scale-95 cursor-pointer sm:px-3.5";

const isVideoLike = (url, mimeType = "", type = "") => {
  const cleanUrl = typeof url === "string" ? url.split("?")[0] : "";
  return (
    String(mimeType || "").toLowerCase().startsWith("video/") ||
    String(type || "").toLowerCase() === "video" ||
    cleanUrl.startsWith("data:video/") ||
    /\.(mp4|webm|mov|avi|m4v)$/i.test(cleanUrl)
  );
};

const countReactionsSafely = (reactions) => {
  if (!reactions) return 0;
  let target = reactions;
  if (typeof target === "string") {
    try { target = JSON.parse(target); } catch (_) { return 0; }
  }
  if (typeof target !== "object" || target === null) return 0;
  return Object.values(target).reduce((a, b) => a + (typeof b === "number" ? b : 0), 0);
};

const renderTextWithMentions = (text) => {
  if (!text || typeof text !== "string") return text;
  const parts = text.split(/(@[A-Za-z0-9_\u00C0-\u024F]+(?:\s+[A-Za-z0-9_\u00C0-\u024F]+)?)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("@")) {
      return (
        <span key={idx} className="text-brand-500 font-semibold mr-0.5">
          {part}
        </span>
      );
    }
    return part;
  });
};

const isStaticDemoComment = (comment) => {
  const author = String(comment?.author || "").trim().toLowerCase();
  const text = String(comment?.text || "").trim().toLowerCase();
  return (
    (author === "sarah mitchell" && text === "this is a beautiful memory! thanks for sharing.") ||
    (author === "robert mitchell" && text === "wow, brings back so many memories.")
  );
};

const realCommentsOnly = (commentsList) => (Array.isArray(commentsList) ? commentsList.filter((comment) => !isStaticDemoComment(comment)) : []);

const flattenReplies = (repliesList, rootAuthor = "") => {
  if (!Array.isArray(repliesList)) return [];
  const flat = [];
  const visited = new Set();
  const traverse = (list, parentAuthor = rootAuthor, depth = 0) => {
    if (!Array.isArray(list)) return [];
    list.forEach((item) => {
      if (!item) return;
      const key = item.id || item._id;
      if (key && visited.has(key)) return;
      if (key) visited.add(key);
      const { replies, ...rest } = item;
      const isSubReply = depth > 0 || Boolean(item.parentCommentId && item.parentCommentId !== item.id);
      flat.push({
        ...rest,
        isSubReply,
        replyToAuthor: parentAuthor || rootAuthor
      });
      if (Array.isArray(replies) && replies.length > 0) {
        traverse(replies, item.author || parentAuthor, depth + 1);
      }
    });
  };
  traverse(repliesList, rootAuthor, 0);
  return flat;
};

function MemoryViewModalContent() {
  const { isAuthenticated, firebaseUser, getToken } = useAuth();
  
  const [isOpen, setIsOpen] = useState(false);
  const [memory, setMemory] = useState(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState({});

  // Custom Delete Confirmation Popup State
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Custom Share Modal State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  // Editing State
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMood, setEditMood] = useState("");
  const [editVisibility, setEditVisibility] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Facebook-Style Memory Reaction Picker State
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false);
  const [userReaction, setUserReaction] = useState(null);
  const [reactionCounts, setReactionCounts] = useState({
    heart: 0,
    like: 0,
    care: 0,
    haha: 0,
    wow: 0,
    angry: 0,
  });

  // Comments & Replies State (With Comment Reaction Picker)
  const [showCommentsSection, setShowCommentsSection] = useState(true);
  const [comments, setComments] = useState([]);
  const [commentInput, setCommentInput] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [replyInput, setReplyInput] = useState("");
  const [isPostingReply, setIsPostingReply] = useState(false);
  const [activeCommentPickerId, setActiveCommentPickerId] = useState(null); // Active emoji picker for comments/replies
  const [expandedReplies, setExpandedReplies] = useState({});

  // Story Layers State (Voice & Text Perspectives)
  const [storyLayers, setStoryLayers] = useState([]);
  const [isAddingLayer, setIsAddingLayer] = useState(false);
  const [layerText, setLayerText] = useState("");
  const [isSubmittingLayer, setIsSubmittingLayer] = useState(false);
  const [isRecordingLayer, setIsRecordingLayer] = useState(false);
  const [layerRecordSecs, setLayerRecordSecs] = useState(0);
  const [layerAudioBlob, setLayerAudioBlob] = useState(null);
  const [layerAudioUrl, setLayerAudioUrl] = useState(null);
  const layerRecorderRef = useRef(null);
  const layerTimerRef = useRef(null);

  const startLayerRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      layerRecorderRef.current = recorder;
      const chunks = [];

      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setLayerAudioBlob(blob);
        setLayerAudioUrl(url);
        stream.getTracks().forEach(t => t.stop());
      };

      recorder.start();
      setIsRecordingLayer(true);
      setLayerRecordSecs(0);
      layerTimerRef.current = setInterval(() => setLayerRecordSecs(s => s + 1), 1000);
    } catch (err) {
      console.error("Mic access error:", err);
      toast.error("Could not access microphone.");
    }
  };

  const stopLayerRecording = () => {
    if (layerRecorderRef.current && isRecordingLayer) {
      layerRecorderRef.current.stop();
      setIsRecordingLayer(false);
      if (layerTimerRef.current) clearInterval(layerTimerRef.current);
    }
  };

  const cancelLayerRecording = () => {
    if (layerRecorderRef.current && isRecordingLayer) layerRecorderRef.current.stop();
    setIsRecordingLayer(false);
    setLayerAudioBlob(null);
    setLayerAudioUrl(null);
    setLayerRecordSecs(0);
    if (layerTimerRef.current) clearInterval(layerTimerRef.current);
  };

  const handleAddStoryLayer = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!layerText.trim() && !layerAudioBlob && !layerAudioUrl) return;

    setIsSubmittingLayer(true);
    try {
      const memId = memory?._id || memory?.id;
      let token = null;
      try { token = await getToken(); } catch (_) {}
      if (!token && typeof window !== "undefined") {
        token = localStorage.getItem("spokenOdysseyToken") || localStorage.getItem("token");
      }

      let audioDataUrl = layerAudioUrl;
      if (layerAudioBlob) {
        audioDataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(layerAudioBlob);
        });
      }

      if (token && memId) {
        const newLayer = await addMemoryStoryLayer(token, memId, {
          text: layerText.trim() || "Voice Story Layer",
          audioUrl: audioDataUrl,
        });

        if (newLayer) {
          setStoryLayers(prev => [...prev, newLayer]);
          setLayerText("");
          cancelLayerRecording();
          setIsAddingLayer(false);
        }
      } else {
        console.warn("Could not submit story layer: Missing token or memory ID", { token: !!token, memId });
      }
    } catch (err) {
      console.error("Add story layer error:", err);
    } finally {
      setIsSubmittingLayer(false);
    }
  };

  // Audio Player State (Custom Tick Player)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const audioPlayerRef = useRef(null);

  // Video Player State (Play, Pause, Resume, Speed Controls)
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [videoPlaybackSpeed, setVideoPlaybackSpeed] = useState(1);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const videoPlayerRef = useRef(null);

  useEffect(() => {
    const handleOpen = async (e) => {
      try {
        if (!e || !e.detail) return;
        const mem = e.detail;
        setMemory(mem);
        setActiveMediaIndex(0);
        setIsLightboxOpen(false);
        setIsPlayingAudio(false);
        setIsPlayingVideo(false);
        setAudioCurrentTime(0);
        setVideoCurrentTime(0);
        setBrokenImages({});
        setIsEditing(false);
        setIsDeleteConfirmOpen(false);
        setIsShareModalOpen(false);
        setIsCopied(false);
        setIsReactionPickerOpen(false);
        setActiveReplyId(null);
        setActiveCommentPickerId(null);
        setUserReaction(mem.userReaction || null);

        if (mem.reactions && typeof mem.reactions === "object") {
          setReactionCounts({
            heart: mem.reactions.heart || (typeof mem.likes === "number" ? mem.likes : 0),
            like: mem.reactions.like || 0,
            care: mem.reactions.care || 0,
            haha: mem.reactions.haha || 0,
            wow: mem.reactions.wow || 0,
            angry: mem.reactions.angry || 0,
          });
        } else {
          setReactionCounts({
            heart: typeof mem.likes === "number" ? mem.likes : 0,
            like: 0,
            care: 0,
            haha: 0,
            wow: 0,
            angry: 0,
          });
        }

        // Load real comments only; do not seed video memories from static/local demo comments.
        let initialComments = [];
        const memId = mem.id || mem._id || mem.memoryId;
        const openedMediaList = [];
        const collectOpenedMedia = (item) => {
          if (!item) return;
          if (typeof item === "string") openedMediaList.push({ url: item });
          else openedMediaList.push(item);
        };
        if (Array.isArray(mem.mediaList)) mem.mediaList.forEach(collectOpenedMedia);
        if (Array.isArray(mem.media)) mem.media.forEach(collectOpenedMedia);
        if (Array.isArray(mem.videos)) mem.videos.forEach(collectOpenedMedia);
        if (mem.videoUrl) openedMediaList.push({ url: mem.videoUrl, type: "video" });
        if (mem.mediaUrl) openedMediaList.push({ url: mem.mediaUrl, mediaMimeType: mem.mediaMimeType });
        const openedAsVideo = String(mem.type || "").toLowerCase() === "video" || openedMediaList.some((item) => isVideoLike(item.mediaUrl || item.url, item.mediaMimeType, item.type));
        try {
          const savedComments = localStorage.getItem(`comments_${memId}`);
          if (savedComments) {
            initialComments = realCommentsOnly(JSON.parse(savedComments));
          } else if (Array.isArray(mem.comments) && mem.comments.length > 0) {
            initialComments = realCommentsOnly(mem.comments);
          }
        } catch (_) {}

        setComments(initialComments);
        setIsOpen(true);

        if (memId) {
          try {
            let token = isAuthenticated && firebaseUser ? await getToken() : null;
            if (!token && typeof window !== "undefined") {
              token = localStorage.getItem("spokenOdysseyToken") || localStorage.getItem("token");
            }

            // Fetch live memory details (photos, audio notes, media, reactions) from PostgreSQL
            if (token) {
              try {
                const liveMemory = await getMemoryDetailsFromBackend(token, memId);
                if (liveMemory) {
                  // HYDRATE FULL MEMORY DETAILS: photos, mediaFiles, audioUrl, tags, owner
                  setMemory(prev => ({
                    ...prev,
                    ...liveMemory,
                    id: liveMemory.id || memId,
                    audioUrl: liveMemory.audioUrl || liveMemory.voiceAssetUrl || prev?.audioUrl,
                    mediaFiles: (Array.isArray(liveMemory.mediaFiles) && liveMemory.mediaFiles.length > 0) ? liveMemory.mediaFiles : (prev?.mediaFiles || [])
                  }));

                  // Update reaction counts with fresh DB data
                  if (liveMemory.reactions && typeof liveMemory.reactions === "object") {
                    setReactionCounts({
                      heart: liveMemory.reactions.heart || 0,
                      like: liveMemory.reactions.like || 0,
                      care: liveMemory.reactions.care || 0,
                      haha: liveMemory.reactions.haha || 0,
                      wow: liveMemory.reactions.wow || 0,
                      angry: liveMemory.reactions.angry || 0,
                    });
                  }
                  // Update userReaction with fresh DB state
                  if (liveMemory.userReaction !== undefined) {
                    setUserReaction(liveMemory.userReaction || null);
                  }
                  // Dispatch event so Discovery cards also sync
                  const freshTotal = liveMemory.totalReactions ?? liveMemory.likes ?? 0;
                  window.dispatchEvent(
                    new CustomEvent("memoryReactionUpdated", {
                      detail: {
                        memoryId: memId,
                        userReaction: liveMemory.userReaction || null,
                        totalReactions: freshTotal,
                      },
                    })
                  );
                }
              } catch (detailErr) {
                console.warn("Failed to fetch live memory details:", detailErr.message);
              }
            }

            // Fetch live comments from backend
            const backendComments = await getMemoryCommentsFromBackend(token, memId);
            if (Array.isArray(backendComments)) {
              const realBackendComments = realCommentsOnly(backendComments);
              setComments(realBackendComments);
              try {
                localStorage.setItem(`comments_${memId}`, JSON.stringify(realBackendComments));
                const saved = localStorage.getItem("spokenOdysseyLocalMemories");
                if (saved) {
                  const parsed = JSON.parse(saved);
                  const updated = parsed.map((m) => ((m.id || m._id) === memId ? { ...m, comments: realBackendComments } : m));
                  localStorage.setItem("spokenOdysseyLocalMemories", JSON.stringify(updated));
                }
              } catch (_) {}
            }

            // Fetch live story layers (family perspectives) from backend
            try {
              const layers = await getMemoryStoryLayers(token, memId);
              if (Array.isArray(layers)) {
                setStoryLayers(layers);
              }
            } catch (_) {}
          } catch (err) {
            console.warn("Failed to sync data from backend:", err.message);
          }
        }
      } catch (err) {
        console.error("Error opening memory view modal:", err);
      }
    };

    window.addEventListener("openMemoryView", handleOpen);
    return () => window.removeEventListener("openMemoryView", handleOpen);
  }, [isAuthenticated, firebaseUser, getToken]);

  // Smart 5-second background polling for live reaction updates while modal is open
  useEffect(() => {
    if (!isOpen || !memory) return;
    const memId = memory.id || memory._id;
    if (!memId) return;

    const pollInterval = setInterval(async () => {
      try {
        const token = isAuthenticated && firebaseUser ? await getToken() : null;
        const liveMemory = await getMemoryDetailsFromBackend(token, memId);
        if (liveMemory) {
          if (liveMemory.reactions && typeof liveMemory.reactions === "object") {
            setReactionCounts({
              heart: liveMemory.reactions.heart || 0,
              like: liveMemory.reactions.like || 0,
              care: liveMemory.reactions.care || 0,
              haha: liveMemory.reactions.haha || 0,
              wow: liveMemory.reactions.wow || 0,
              angry: liveMemory.reactions.angry || 0,
            });
          }
          if (liveMemory.userReaction !== undefined) {
            setUserReaction(liveMemory.userReaction || null);
          }
          const freshTotal = liveMemory.totalReactions ?? liveMemory.likes ?? 0;
          window.dispatchEvent(
            new CustomEvent("memoryReactionUpdated", {
              detail: {
                memoryId: memId,
                userReaction: liveMemory.userReaction || null,
                totalReactions: freshTotal,
              },
            })
          );
        }
      } catch (_) {}
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [isOpen, memory, isAuthenticated, firebaseUser, getToken]);

  // Real-Time Socket.io connection for Instant Comments, Replies & Reactions (Zero Refresh)
  useEffect(() => {
    if (!isOpen || !memory) return;
    const memId = memory.id || memory._id;
    if (!memId) return;

    const backendUrl = getBackendBaseUrl() || "http://localhost:5001";
    const socket = io(backendUrl, {
      autoConnect: false,
      auth: (callback) => {
        getToken().then((token) => callback({ token })).catch(() => callback({}));
      },
      transports: ["websocket", "polling"],
    });
    socket.on("connect", () => socket.emit("join:memory_room", memId));

    // Listen for live comments & replies
    socket.on("comment:new", (eventData) => {
      if (!eventData || String(eventData.memoryId) !== String(memId)) return;
      const newComment = eventData.comment;
      if (!newComment) return;

      const newId = newComment.id || newComment._id;
      const newText = (newComment.text || "").trim();

      setComments((prevComments) => {
        // 1. Check if comment ID already exists
        const existsById = prevComments.some(c => (c.id || c._id) === newId);
        if (existsById) return prevComments;

        if (eventData.parentCommentId) {
          // It's a reply to an existing comment
          return prevComments.map((c) => {
            if ((c.id || c._id) === eventData.parentCommentId) {
              const currentReplies = Array.isArray(c.replies) ? c.replies : [];
              const replyExists = currentReplies.some(r => (r.id || r._id) === newId);
              if (replyExists) return c;

              // Filter out matching temporary local reply if text matches
              const cleanReplies = currentReplies.filter(r => {
                const isTemp = String(r.id || r._id || "").startsWith("reply-");
                const rText = (r.text || "").trim();
                if (isTemp && rText === newText) return false;
                return true;
              });

              return { ...c, replies: [...cleanReplies, newComment] };
            }
            return c;
          });
        } else {
          // Top-level comment: Filter out matching temporary local comment if text matches
          const cleanComments = prevComments.filter(c => {
            const isTemp = String(c.id || c._id || "").startsWith("comment-");
            const cText = (c.text || "").trim();
            if (isTemp && cText === newText) return false;
            return true;
          });

          return [...cleanComments, newComment];
        }
      });
    });

    // Listen for live comment reactions
    socket.on("comment:reaction", (eventData) => {
      if (!eventData || String(eventData.memoryId) !== String(memId)) return;
      const { commentId, reactions } = eventData;
      if (!commentId || !reactions) return;

      setComments((prevComments) => {
        return prevComments.map((c) => {
          if ((c.id || c._id) === commentId) {
            return { ...c, reactionsCount: reactions };
          }
          if (Array.isArray(c.replies)) {
            const updatedReplies = c.replies.map((r) => {
              if ((r.id || r._id) === commentId) {
                return { ...r, reactionsCount: reactions };
              }
              return r;
            });
            return { ...c, replies: updatedReplies };
          }
          return c;
        });
      });
    });

    // Listen for live story reactions
    socket.on("memory:reaction", (eventData) => {
      if (!eventData || String(eventData.memoryId) !== String(memId)) return;
      if (eventData.reactions && typeof eventData.reactions === "object") {
        setReactionCounts({
          heart: eventData.reactions.heart || 0,
          like: eventData.reactions.like || 0,
          care: eventData.reactions.care || 0,
          haha: eventData.reactions.haha || 0,
          wow: eventData.reactions.wow || 0,
          angry: eventData.reactions.angry || 0,
        });
      }
    });

    socket.connect();

    return () => {
      socket.emit("leave:memory_room", memId);
      socket.disconnect();
    };
  }, [isOpen, memory, isAuthenticated, getToken]);

  const mediaList = useMemo(() => {
    if (!memory) return [];
    const list = [];

    const getCleanMediaKey = (u) => {
      if (!u || typeof u !== "string") return "";
      const clean = u.split("?")[0];
      const parts = clean.split("/");
      return parts[parts.length - 1];
    };

    const addMediaItem = (rawUrl, defaultType = "image", mimeType = "", thumbnailUrl = "") => {
      const norm = normalizeMediaUrl(rawUrl);
      if (!norm) return;
      const cleanKey = getCleanMediaKey(norm);
      if (cleanKey && !list.some((m) => getCleanMediaKey(m.url) === cleanKey)) {
        const isVid = isVideoLike(norm, mimeType, defaultType);
        list.push({
          url: norm,
          rawUrl,
          type: isVid ? "video" : "image",
          poster: normalizeMediaUrl(thumbnailUrl) || undefined,
        });
      }
    };

    // Check memory type first to prevent adding video media for voice memories
    const memoryType = String(memory.type || "").toLowerCase();

    // Only process mediaList if not voice memory
    if (memoryType !== "voice") {
      if (Array.isArray(memory.mediaList) && memory.mediaList.length > 0) {
        memory.mediaList.forEach((item) => {
          const url = item?.mediaUrl || item?.url;
          addMediaItem(url, item?.type, item?.mediaMimeType, item?.thumbnailUrl);
        });
      }
    }

    // Only process media if not voice memory
    if (memoryType !== "voice") {
      if (Array.isArray(memory.media) && memory.media.length > 0) {
        memory.media.forEach((item) => {
          if (typeof item === "string") {
            addMediaItem(item);
          } else if (item?.url) {
            addMediaItem(item.url, item.type, item.mediaMimeType || item.mimeType, item.thumbnailUrl);
          } else if (item?.mediaUrl) {
            addMediaItem(item.mediaUrl, item.type, item.mediaMimeType, item.thumbnailUrl);
          }
        });
      } else if (memory.media) {
        const url = typeof memory.media === "string" ? memory.media : (memory.media.url || memory.media.mediaUrl);
        addMediaItem(url, memory.media.type, memory.media.mediaMimeType, memory.media.thumbnailUrl);
      }
    }

    if (Array.isArray(memory.images)) {
      memory.images.forEach((img) => {
        const url = typeof img === "string" ? img : img?.url;
        addMediaItem(url, "image");
      });
    }

    // Only add videos if memory type is not Voice
    if (memoryType !== "voice") {
      if (Array.isArray(memory.videos)) {
        memory.videos.forEach((vid) => {
          const url = typeof vid === "string" ? vid : vid?.url;
          addMediaItem(url, "video");
        });
      }
    }

    if (memory.image) addMediaItem(memory.image, "image");
    if (memory.cover) addMediaItem(memory.cover, "image");
    // Only add video-related media if memory type is not Voice
    if (memoryType !== "voice") {
      if (memory.videoUrl) addMediaItem(memory.videoUrl, "video");
      if (isVideoLike(memory.audioUrl)) addMediaItem(memory.audioUrl, "video");
      if (isVideoLike(memory.audio)) addMediaItem(memory.audio, "video");
      if (memory.mediaUrl && (!memory.audioUrl || isVideoLike(memory.mediaUrl, memory.mediaMimeType))) addMediaItem(memory.mediaUrl, undefined, memory.mediaMimeType, memory.thumbnailUrl);
      if (memory.fileUrl) addMediaItem(memory.fileUrl, undefined, memory.mediaMimeType);
    }

    if ((memoryType === "video" || memoryType === "visual" || memoryType === "photo") && list.some((m) => m.type === "video")) {
      return [...list].sort((a, b) => (a.type === "video" ? -1 : 0) - (b.type === "video" ? -1 : 0));
    }

    return list;
  }, [memory]);

  const hasMedia = mediaList.length > 0;

  const rawAudioUrl = 
    memory?.audioUrl || 
    memory?.audio || 
    (memory?.type?.toLowerCase() === "voice" || memory?.type?.toLowerCase() === "audio" 
      ? (memory?.mediaUrl || memory?.url || memory?.fileUrl || memory?.mediaList?.[0]?.mediaUrl || memory?.mediaList?.[0]?.url) 
      : null);
  
  const audioSrc = normalizeMediaUrl(rawAudioUrl);
  const hasVideoMedia = mediaList.some((item) => item.type === "video");
  const memoryTypeStr = String(memory?.type || "").toLowerCase();
  const isMilestone = memoryTypeStr === "milestone" || (Array.isArray(memory?.tags) && memory.tags.some(t => String(t).toLowerCase() === "milestone"));
  const isVoice = !isMilestone && !hasVideoMedia && (memoryTypeStr === "voice" || memoryTypeStr === "audio" || (Boolean(memory?.audioUrl || memory?.audio) && !hasMedia));
  const currentUserId = firebaseUser?.uid || firebaseUser?.id || firebaseUser?.sub || null;
  const memoryOwnerId = memory?.ownerId || memory?.ownerFirebaseUid || memory?.owner?.id || null;
  const isOwner = !!(currentUserId && memoryOwnerId && String(currentUserId).trim() === String(memoryOwnerId).trim());

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen || mediaList.length <= 1) return;
      if (e.key === "ArrowRight") {
        setActiveMediaIndex((prev) => (prev + 1) % mediaList.length);
      } else if (e.key === "ArrowLeft") {
        setActiveMediaIndex((prev) => (prev - 1 + mediaList.length) % mediaList.length);
      } else if (e.key === "Escape") {
        if (isLightboxOpen) setIsLightboxOpen(false);
        else if (isShareModalOpen) setIsShareModalOpen(false);
        else if (isDeleteConfirmOpen) setIsDeleteConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, mediaList.length, isLightboxOpen, isShareModalOpen, isDeleteConfirmOpen]);

  const memoryDate = useMemo(() => {
    if (!memory) return "Recent";
    const rawVal = memory.date || memory.createdAt || memory.occurredAt || memory.displayDate;
    if (!rawVal && memory.year) return (memory.month ? `${memory.month} ${memory.year}` : String(memory.year));
    if (!rawVal) return "Recent";
    const strVal = String(rawVal).trim();
    if (/^\d{4}$/.test(strVal)) return (memory.month ? `${memory.month} ${strVal}` : String(strVal));
    const d = new Date(rawVal);
    if (!isNaN(d.getTime())) return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    return strVal;
  }, [memory]);

  // Total count including root comments, replies, and sub-replies
  const totalCommentsAndRepliesCount = useMemo(() => {
    if (!Array.isArray(comments)) return 0;
    let count = 0;
    const visited = new Set();
    const countRecursively = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach((item) => {
        if (!item) return;
        const key = item.id || item._id;
        if (key && visited.has(key)) return;
        if (key) visited.add(key);
        count++;
        if (Array.isArray(item.replies) && item.replies.length > 0) {
          countRecursively(item.replies);
        }
      });
    };
    try {
      countRecursively(comments);
    } catch (_) {}
    return count;
  }, [comments]);

  const displayTitle = useMemo(() => {
    if (!memory) return "Memory";
    if (typeof memory.title === "string") return memory.title;
    if (memory.title && typeof memory.title === "object") {
      return memory.title.title || memory.title.text || memory.title.name || "Memory";
    }
    return String(memory.title || "Memory");
  }, [memory]);

  const displayDescription = useMemo(() => {
    if (!memory) return "";
    if (typeof memory.description === "string") return memory.description;
    if (memory.description && typeof memory.description === "object") {
      return memory.description.description || memory.description.text || memory.description.content || "";
    }
    return String(memory.description || "");
  }, [memory]);

  const displayTags = useMemo(() => {
    if (!memory || !memory.tags) return ["reflection", "archive"];
    const tagsArr = Array.isArray(memory.tags) ? memory.tags : [memory.tags];
    return tagsArr.map((t) => {
      if (typeof t === "string") return t;
      if (t && typeof t === "object") return t.name || t.label || t.tag || "tag";
      return String(t || "");
    }).filter(Boolean);
  }, [memory]);

  if (!isOpen || !memory) return null;

  const handleClose = () => {
    setIsLightboxOpen(false);
    setIsDeleteConfirmOpen(false);
    setIsShareModalOpen(false);
    setIsOpen(false);
    setTimeout(() => setMemory(null), 300);
  };

  const rawPrivacy = (memory?.privacy || memory?.visibility || "Private").toString();
  const privacyStr = rawPrivacy.charAt(0).toUpperCase() + rawPrivacy.slice(1).toLowerCase();
  const activeMedia = mediaList[activeMediaIndex] || mediaList[0];
  const isVideoMemory = activeMedia?.type === "video" || mediaList.some((item) => item.type === "video");

  const prevMedia = () => {
    setIsPlayingVideo(false);
    setActiveMediaIndex((prev) => (prev - 1 + mediaList.length) % mediaList.length);
  };

  const nextMedia = () => {
    setIsPlayingVideo(false);
    setActiveMediaIndex((prev) => (prev + 1) % mediaList.length);
  };

  const togglePlayAudio = () => {
    if (!audioPlayerRef.current) return;
    if (isPlayingAudio) {
      audioPlayerRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioPlayerRef.current.playbackRate = playbackSpeed;
      audioPlayerRef.current.play().catch((err) => {
        console.error("Audio playback error:", err);
      });
      setIsPlayingAudio(true);
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = speed;
    }
  };

  const togglePlayVideo = () => {
    if (!videoPlayerRef.current) return;
    if (isPlayingVideo) {
      videoPlayerRef.current.pause();
      setIsPlayingVideo(false);
    } else {
      videoPlayerRef.current.playbackRate = videoPlaybackSpeed;
      videoPlayerRef.current.play().catch((err) => {
        console.error("Video playback error:", err);
      });
      setIsPlayingVideo(true);
    }
  };

  const handleVideoSpeedChange = (speed) => {
    setVideoPlaybackSpeed(speed);
    if (videoPlayerRef.current) {
      videoPlayerRef.current.playbackRate = speed;
    }
  };

  // --- MEMORY REACTION HANDLING ---
  const handleSelectReaction = async (reactionId) => {
    setIsReactionPickerOpen(false);
    const memId = memory._id || memory.id;
    if (!memId) return;

    // Snapshot previous state for rollback
    const prevUserReaction = userReaction;
    const prevCounts = { ...reactionCounts };

    const isRemoving = userReaction === reactionId;
    const nextReaction = isRemoving ? null : reactionId;

    const nextCounts = {
      ...reactionCounts,
      [reactionId]: isRemoving ? Math.max(0, (reactionCounts[reactionId] || 0) - 1) : (reactionCounts[reactionId] || 0) + 1,
      ...(userReaction && userReaction !== reactionId
        ? { [userReaction]: Math.max(0, (reactionCounts[userReaction] || 0) - 1) }
        : {}),
    };

    // Optimistic UI update
    setUserReaction(nextReaction);
    setReactionCounts(nextCounts);

    const totalCount = Object.values(nextCounts).reduce((a, b) => a + b, 0);

    // Broadcast event for UI sync across cards
    window.dispatchEvent(
      new CustomEvent("memoryReactionUpdated", {
        detail: {
          memoryId: memId,
          userReaction: nextReaction,
          totalReactions: totalCount,
          reactionCounts: nextCounts,
        },
      })
    );

    if (isAuthenticated && firebaseUser) {
      try {
        const token = await getToken();
        const resData = await reactToMemoryOnBackend(token, memId, reactionId);

        if (resData) {
          // Sync with exact backend state
          if (resData.userReaction !== undefined) {
            setUserReaction(resData.userReaction);
          }
          if (resData.reactions && typeof resData.reactions === "object") {
            setReactionCounts({
              heart: resData.reactions.heart || 0,
              like: resData.reactions.like || 0,
              care: resData.reactions.care || 0,
              haha: resData.reactions.haha || 0,
              wow: resData.reactions.wow || 0,
              angry: resData.reactions.angry || 0,
            });
          }
        }
      } catch (err) {
        console.warn("Could not save reaction on backend, rolling back state:", err.message);
        // Rollback state on failure
        setUserReaction(prevUserReaction);
        setReactionCounts(prevCounts);

        const rolledBackTotal = Object.values(prevCounts).reduce((a, b) => a + b, 0);
        window.dispatchEvent(
          new CustomEvent("memoryReactionUpdated", {
            detail: {
              memoryId: memId,
              userReaction: prevUserReaction,
              totalReactions: rolledBackTotal,
              reactionCounts: prevCounts,
            },
          })
        );
      }
    }
  };

  const totalReactionsCount = Object.values(reactionCounts).reduce((a, b) => a + b, 0);
  const activeReactionMeta = REACTION_EMOJIS.find(r => r.id === userReaction);

  // --- COMMENT SUBMISSION & MULTI-EMOJI REACTION HANDLING ---
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    setIsPostingComment(true);

    const memId = memory._id || memory.id;
    const newCommentObj = {
      id: `comment-${Date.now()}`,
      author: firebaseUser?.displayName || "You",
      avatar: firebaseUser?.photoURL || "",
      text: commentInput.trim(),
      time: "Just now",
      reactions: { like: 0 },
      replies: [],
      createdAt: new Date().toISOString(),
    };

    const nextComments = [...comments, newCommentObj];
    setComments(nextComments);
    setCommentInput("");

    // Persist to local memories cache & comments cache
    try {
      localStorage.setItem(`comments_${memId}`, JSON.stringify(nextComments));
      window.dispatchEvent(new CustomEvent(`commentsUpdated_${memId}`, { detail: totalCommentsAndRepliesCount + 1 }));

      const saved = localStorage.getItem("spokenOdysseyLocalMemories");
      if (saved) {
        const parsed = JSON.parse(saved);
        const updated = parsed.map((m) => ((m.id || m._id) === memId ? { ...m, comments: nextComments } : m));
        localStorage.setItem("spokenOdysseyLocalMemories", JSON.stringify(updated));
      }
    } catch (_) {}

    if (isAuthenticated && firebaseUser) {
      try {
        const token = await getToken();
        await addMemoryCommentOnBackend(token, memId, commentInput.trim());
      } catch (err) {
        console.warn("Backend add comment error:", err.message);
      }
    }
    setIsPostingComment(false);
  };

  const handleAddReply = async (e, rootCommentId, parentCommentId = null, replyToAuthor = "") => {
    e.preventDefault();
    if (!replyInput.trim()) return;
    setIsPostingReply(true);

    const targetParentId = parentCommentId || rootCommentId;
    const memId = memory._id || memory.id;
    const prefixedText = replyToAuthor ? `@${replyToAuthor} ${replyInput.trim()}` : replyInput.trim();

    const replyObj = {
      id: `reply-${Date.now()}`,
      author: firebaseUser?.displayName || "You",
      avatar: firebaseUser?.photoURL || "",
      text: prefixedText,
      time: "Just now",
      parentCommentId: targetParentId,
      createdAt: new Date().toISOString(),
    };

    const nextComments = comments.map((c) => {
      if (c.id === rootCommentId || c._id === rootCommentId) {
        return {
          ...c,
          replies: [...(c.replies || []), replyObj],
        };
      }
      return c;
    });

    setComments(nextComments);
    setExpandedReplies((prev) => ({ ...prev, [rootCommentId]: true }));
    setReplyInput("");
    setActiveReplyId(null);

    // Persist to local memories cache & comments cache
    try {
      localStorage.setItem(`comments_${memId}`, JSON.stringify(nextComments));
      window.dispatchEvent(new CustomEvent(`commentsUpdated_${memId}`, { detail: totalCommentsAndRepliesCount + 1 }));

      const saved = localStorage.getItem("spokenOdysseyLocalMemories");
      if (saved) {
        const parsed = JSON.parse(saved);
        const updated = parsed.map((m) => ((m.id || m._id) === memId ? { ...m, comments: nextComments } : m));
        localStorage.setItem("spokenOdysseyLocalMemories", JSON.stringify(updated));
      }
    } catch (_) {}

    if (isAuthenticated && firebaseUser) {
      try {
        const token = await getToken();
        await addMemoryCommentOnBackend(token, memId, prefixedText, targetParentId);
        const refreshed = await getMemoryCommentsFromBackend(token, memId);
        if (Array.isArray(refreshed) && refreshed.length > 0) {
          setComments(refreshed);
          try {
            localStorage.setItem(`comments_${memId}`, JSON.stringify(refreshed));
          } catch (_) {}
        }
      } catch (err) {
        console.warn("Backend add reply error:", err.message);
      }
    }
    setIsPostingReply(false);
  };

  // MULTI-EMOJI REACTION FOR COMMENTS & REPLIES (Heart, Like, Care, Haha, Wow, Angry)
  const handleReactToComment = async (commentId, reactionType = "like") => {
    const memId = memory._id || memory.id;
    setActiveCommentPickerId(null);

    const updateItemReaction = (item) => {
      const isRemoving = item.userReaction === reactionType;
      const oldReaction = item.userReaction;
      const newReaction = isRemoving ? null : reactionType;
      const currentReactions = { ...(item.reactions || { like: 0, love: 0, haha: 0, wow: 0, sad: 0 }) };

      if (oldReaction && oldReaction !== reactionType) {
        currentReactions[oldReaction] = Math.max(0, (currentReactions[oldReaction] || 1) - 1);
      }
      const count = currentReactions[reactionType] || 0;
      currentReactions[reactionType] = isRemoving ? Math.max(0, count - 1) : count + 1;

      return {
        ...item,
        userReaction: newReaction,
        reactions: currentReactions,
      };
    };

    const updateListRecursively = (list) => {
      if (!Array.isArray(list)) return list;
      return list.map((item) => {
        if (!item) return item;
        const itemId = item.id || item._id;
        if (itemId === commentId) {
          return updateItemReaction(item);
        }
        if (Array.isArray(item.replies) && item.replies.length > 0) {
          return {
            ...item,
            replies: updateListRecursively(item.replies),
          };
        }
        return item;
      });
    };

    const updatedComments = updateListRecursively(comments);
    setComments(updatedComments);

    try {
      localStorage.setItem(`comments_${memId}`, JSON.stringify(updatedComments));
    } catch (_) {}

    if (isAuthenticated && firebaseUser) {
      try {
        const token = await getToken();
        await reactToCommentOnBackend(token, memId, commentId, reactionType);
      } catch (err) {
        console.warn("React comment error:", err.message);
      }
    }
  };

  const toggleExpandReplies = (commentId) => {
    setExpandedReplies((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
  };

  // --- SHARE MODAL LOGIC ---

  const getShareUrl = () => {
    if (typeof window === "undefined") return "";
    const memId = memory?._id || memory?.id;
    return `${window.location.origin}/memories/${memId}`;
  };

  const trackShareOnBackend = async () => {
    if (isAuthenticated && firebaseUser && (memory?._id || memory?.id)) {
      try {
        const token = await getToken();
        await shareMemoryOnBackend(token, memory._id || memory.id);
      } catch (err) {
        console.warn("Could not track share on backend:", err.message);
      }
    }
  };

  const handleCopyLink = () => {
    const shareUrl = getShareUrl();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => null);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
    trackShareOnBackend();
  };

  const handleShare = (e) => {
    if (e) e.stopPropagation();
    const shareUrl = getShareUrl();

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => null);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }

    trackShareOnBackend();
    setIsShareModalOpen(true);

    if (typeof navigator !== "undefined" && navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      navigator.share({
        title: memory?.title || "Spoken Odyssey Memory",
        text: memory?.description || "Check out this memory on Spoken Odyssey",
        url: shareUrl,
      }).catch(() => null);
    }
  };

  const handleNativeShare = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({
        title: memory?.title || "Spoken Odyssey Memory",
        text: memory?.description || "Check out this memory on Spoken Odyssey",
        url: getShareUrl(),
      }).then(() => trackShareOnBackend()).catch(() => null);
    } else {
      handleCopyLink();
    }
  };

  const handleExternalShare = (platform) => {
    const url = encodeURIComponent(getShareUrl());
    const title = encodeURIComponent(memory.title || "Spoken Odyssey Memory");
    const text = encodeURIComponent(`Check out "${memory.title || 'Memory'}" on Spoken Odyssey!`);

    let shareUrl = "";
    if (platform === "whatsapp") {
      shareUrl = `https://api.whatsapp.com/send?text=${text}%20${url}`;
    } else if (platform === "facebook") {
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
    } else if (platform === "twitter") {
      shareUrl = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
    } else if (platform === "linkedin") {
      shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
    } else if (platform === "email") {
      shareUrl = `mailto:?subject=${title}&body=${text}%0A%0A${url}`;
    }

    if (shareUrl) {
      window.open(shareUrl, "_blank", "noopener,noreferrer");
      trackShareOnBackend();
    }
  };

  // --- DOWNLOAD, EDIT, DELETE ---

  const handleDownload = () => {
    let targetUrl = activeMedia?.url || audioSrc;
    if (!targetUrl) {
      toast.error("No media file available to download.");
      return;
    }
    const a = document.createElement("a");
    a.href = targetUrl;
    a.download = `${(memory.title || "memory").toLowerCase().replace(/\s+/g, "_")}.${activeMedia?.type === "video" ? "mp4" : isVoice ? "webm" : "png"}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleConfirmDelete = async () => {
    const memId = memory._id || memory.id;
    setIsDeleting(true);

    try {
      const saved = localStorage.getItem("spokenOdysseyLocalMemories");
      if (saved) {
        const parsed = JSON.parse(saved);
        const updated = parsed.filter((m) => (m.id || m._id) !== memId);
        localStorage.setItem("spokenOdysseyLocalMemories", JSON.stringify(updated));
      }

      if (isAuthenticated && firebaseUser) {
        try {
          const token = await getToken();
          await deleteMemoryOnBackend(token, memId);
        } catch (err) {
          console.warn("Backend delete error:", err.message);
        }
      }

      window.dispatchEvent(new CustomEvent("memoryDeleted", { detail: { id: memId } }));
      setIsDeleteConfirmOpen(false);
      handleClose();
    } catch (e) {
      console.error("Delete failed:", e);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleStartEdit = () => {
    setEditTitle(memory.title || "");
    setEditDescription(memory.description || "");
    setEditMood(memory.mood || "Reflective");
    setEditVisibility(privacyStr);
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    const memId = memory._id || memory.id;
    setIsSavingEdit(true);

    const updatedMem = {
      ...memory,
      title: editTitle.trim() || memory.title,
      description: editDescription.trim() || memory.description,
      mood: editMood,
      privacy: editVisibility,
      visibility: editVisibility,
    };

    try {
      const saved = localStorage.getItem("spokenOdysseyLocalMemories");
      if (saved) {
        const parsed = JSON.parse(saved);
        const updated = parsed.map((m) => ((m.id || m._id) === memId ? { ...m, ...updatedMem } : m));
        localStorage.setItem("spokenOdysseyLocalMemories", JSON.stringify(updated));
      }

      let backendUpdatedData = null;
      if (isAuthenticated && firebaseUser) {
        try {
          const token = await getToken();
          const formData = new FormData();
          formData.append("title", editTitle);
          formData.append("description", editDescription);
          formData.append("mood", editMood);
          formData.append("visibility", editVisibility);
          formData.append("privacy", editVisibility);
          backendUpdatedData = await updateMemoryOnBackend(token, memId, formData);
        } catch (err) {
          console.error("Backend memory update error:", err.message);
          toast.error(`Failed to save changes to database: ${err.message}`);
        }
      }

      const finalMem = backendUpdatedData ? { ...updatedMem, ...backendUpdatedData } : updatedMem;

      setMemory(finalMem);
      setIsEditing(false);
      window.dispatchEvent(new CustomEvent("memoryUpdated", { detail: { memory: finalMem } }));
      window.dispatchEvent(new CustomEvent("familyActivityUpdated"));
    } catch (e) {
      console.error("Failed to update memory:", e);
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <>
      <div 
        className="fixed inset-0 z-[100] flex items-end justify-center bg-ink-950/55 animate-fade-in backdrop-blur-sm sm:items-start overflow-y-auto sm:p-6"
        onClick={handleClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={displayTitle || "Memory"}
          className="my-auto relative flex max-h-[94dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl animate-scale-up sm:max-h-[90dvh] sm:min-h-[min(580px,90dvh)] sm:rounded-[28px]"
          onClick={(e) => e.stopPropagation()}
        >
          
          {/* --- HEADER / MEDIA HERO SECTION --- */}

          {/* VOICE MEMORY HEADER */}
          {isVoice && (
            <div className="bg-gradient-to-br from-brand-500 to-[#7b6eff] text-white p-6 sm:p-8 relative flex flex-col">
              <button 
                onClick={handleClose}
                className="absolute top-6 right-6 w-10 h-10 flex items-center justify-center bg-white/20 hover:bg-white text-white hover:text-ink-900 rounded-full transition-colors backdrop-blur-md z-20 cursor-pointer shadow-md"
                title="Close preview"
              >
                <X size={20} strokeWidth={2.5} />
              </button>

              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-md">
                  <Mic size={16} strokeWidth={2.5} />
                </div>
                <span className="text-xs font-semibold tracking-widest uppercase opacity-90">VOICE MEMORY</span>
                {memory?.deviceSource === "AI_GLASSES" && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-semibold tracking-wider backdrop-blur-md flex items-center gap-1 border border-white/30">
                    <Glasses size={12} aria-hidden="true" /> Glasses POV
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                <h2 className="font-display text-[32px] leading-[1.05] sm:text-[44px]">{displayTitle}</h2>
                <TaggedMembersBadge memory={memory} />
              </div>
              <p className="text-white/80 text-xs sm:text-sm font-medium mb-6">{memoryDate}</p>

              {/* Functional Custom Audio Player Bar */}
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 mt-auto shadow-inner">
                {audioSrc && (
                  <audio 
                    ref={audioPlayerRef} 
                    src={audioSrc} 
                    onEnded={() => setIsPlayingAudio(false)} 
                    onTimeUpdate={(e) => setAudioCurrentTime(e.target.currentTime)} 
                    onLoadedMetadata={(e) => setAudioDuration(e.target.duration)} 
                  />
                )}

                <div className="flex items-center gap-4">
                  <button 
                    onClick={togglePlayAudio}
                    className="w-12 h-12 rounded-full bg-white text-brand-500 flex items-center justify-center hover:scale-105 transition-transform shadow-lg shrink-0 cursor-pointer"
                  >
                    {isPlayingAudio ? <Pause size={20} strokeWidth={2.5} /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
                  </button>

                  <div className="flex-1 flex flex-col gap-1.5">
                    {/* Interactive Audio Progress Bar */}
                    <input 
                      type="range"
                      min="0"
                      max={audioDuration || 100}
                      value={audioCurrentTime}
                      onChange={(e) => {
                        const newTime = Number(e.target.value);
                        setAudioCurrentTime(newTime);
                        if (audioPlayerRef.current) audioPlayerRef.current.currentTime = newTime;
                      }}
                      className="w-full h-2 bg-white/30 rounded-lg appearance-none cursor-pointer accent-white"
                    />

                    <div className="flex justify-between text-xs font-semibold text-white/80">
                      <span>{Math.floor(audioCurrentTime / 60)}:{(Math.floor(audioCurrentTime) % 60).toString().padStart(2, '0')}</span>
                      <span>{memory.duration || `${Math.floor((audioDuration || 0) / 60)}:${(Math.floor(audioDuration || 0) % 60).toString().padStart(2, '0')}`}</span>
                    </div>
                  </div>

                  {/* Playback Speed Dropup Menu (3-dots vertical trigger labeled Speed) */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsSpeedMenuOpen(!isSpeedMenuOpen)}
                      className="flex items-center gap-1.5 bg-black/40 hover:bg-black/60 text-white text-xs font-semibold px-2.5 py-1.5 rounded-full border border-white/10 transition-all cursor-pointer shadow-sm"
                      title="Adjust playback speed"
                    >
                      <Gauge size={13} className="text-amber-400" />
                      <span className="hidden sm:inline">Speed</span>
                      <span className="text-brand-200">{playbackSpeed}x</span>
                      <MoreVertical size={14} className="text-white/80" />
                    </button>

                    {isSpeedMenuOpen && (
                      <div className="absolute bottom-full right-0 mb-2 bg-ink-900 border border-ink-700/80 rounded-2xl p-1.5 shadow-2xl z-50 flex flex-col gap-1 min-w-[105px] animate-scale-up backdrop-blur-md">
                        <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-500 border-b border-ink-800 mb-0.5">
                          Speed
                        </div>
                        {[0.75, 1, 1.25, 1.5, 1.75, 2].map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => {
                              handleSpeedChange(spd);
                              setIsSpeedMenuOpen(false);
                            }}
                            className={clsx(
                              "w-full text-left px-2.5 py-1 rounded-xl text-xs font-semibold transition-all flex items-center justify-between cursor-pointer",
                              playbackSpeed === spd
                                ? "bg-brand-500 text-white shadow-sm"
                                : "text-ink-300 hover:bg-ink-800 hover:text-white"
                            )}
                          >
                            <span>{spd}x</span>
                            {playbackSpeed === spd && <Check size={12} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VISUAL / MEDIA MEMORY HERO CAROUSEL */}
          {/* VISUAL / MEDIA MEMORY HERO CAROUSEL */}
          {!isVoice && hasMedia && (
            <div className="p-3 sm:p-4 bg-ink-900 border-b border-ink-800">
              <div className="h-[160px] sm:h-[190px] bg-ink-950 rounded-2xl relative flex flex-col justify-end group select-none overflow-hidden border border-ink-800/80 shadow-inner">
                
                {activeMedia?.type === "video" && (memory?._id || memory?.id) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsLightboxOpen(true);
                    }}
                    className="absolute top-3 right-14 w-9 h-9 flex items-center justify-center bg-black/60 hover:bg-black text-white rounded-full transition-all shadow-xl backdrop-blur-md z-30 cursor-pointer border border-white/10"
                    title="Open full screen video preview"
                    aria-label="Open full screen video preview"
                  >
                    <ExternalLink size={17} strokeWidth={2.5} />
                  </button>
                )}

                {/* Floating X Cross Close Button */}
                <button 
                  onClick={handleClose}
                  className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-black/60 hover:bg-black text-white rounded-full transition-all shadow-xl backdrop-blur-md z-30 cursor-pointer border border-white/10"
                  title="Close preview"
                >
                  <X size={18} strokeWidth={2.5} />
                </button>

                {/* Media Display (Fixed height, object-cover filling rectangular container) */}
                {activeMedia?.type === "video" ? (
                  <div className="absolute inset-0 w-full h-full bg-black z-20">
                    <VideoPlayer 
                      src={activeMedia?.url} 
                      poster={activeMedia?.poster}
                      title={memory.title}
                      onNext={mediaList.length > 1 ? nextMedia : undefined}
                      onPrev={mediaList.length > 1 ? prevMedia : undefined}
                      hasNext={mediaList.length > 1 && activeMediaIndex < mediaList.length - 1}
                      hasPrev={mediaList.length > 1 && activeMediaIndex > 0}
                    />
                  </div>
                ) : brokenImages[activeMedia?.url] ? (
                  <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-ink-900 to-ink-950 text-ink-500 p-6 text-center">
                    <ImageIcon size={40} className="mb-2 opacity-50 text-brand-300" />
                    <span className="font-semibold text-sm text-ink-200">{memory.title}</span>
                    <span className="text-xs opacity-60 mt-1">Photo memory placeholder</span>
                  </div>
                ) : (
                  <div 
                    className="absolute inset-0 w-full h-full cursor-zoom-in"
                    onClick={() => setIsLightboxOpen(true)}
                    title="Click to expand full screen"
                  >
                    <img 
                      src={activeMedia?.url} 
                      alt={memory.title || "Photo memory"}
                      onError={() => setBrokenImages(prev => ({ ...prev, [activeMedia?.url]: true }))}
                      className="w-full h-full object-cover opacity-95 transition-all duration-300 group-hover:scale-105"
                    />
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/50 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity z-20">
                      <Maximize2 size={12} /> Click to expand
                    </div>
                  </div>
                )}

                {/* Dark gradient overlay for title contrast */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none z-10" />

                {/* Carousel Arrows */}
                {mediaList.length > 1 && activeMedia?.type !== "video" && (
                  <>
                    <button 
                      onClick={prevMedia}
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-all z-20 shadow-lg cursor-pointer"
                      title="Previous media"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button 
                      onClick={nextMedia}
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-all z-20 shadow-lg cursor-pointer"
                      title="Next media"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}

                {/* Header Overlay (Title, Date & Badge over covered image) */}
                <div className="relative z-20 p-4 sm:p-5 pt-0 pointer-events-none">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <div className="px-2.5 py-0.5 rounded-full bg-blue-500 text-white flex items-center gap-1 text-[11px] font-semibold shadow-sm">
                      {activeMedia?.type === "video" ? <Film size={12} /> : <ImageIcon size={12} />}
                      <span>{activeMedia?.type === "video" ? "VIDEO MEMORY" : "PHOTO MEMORY"}</span>
                    </div>
                    {memory?.deviceSource === "AI_GLASSES" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-500 text-white text-[11px] font-semibold shadow-sm flex items-center gap-1">
                        <Glasses size={12} aria-hidden="true" /> Glasses POV
                      </span>
                    )}
                    {mediaList.length > 1 && activeMedia?.type !== "video" && (
                      <span className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[11px] font-semibold backdrop-blur-md">
                        {activeMediaIndex + 1} of {mediaList.length}
                      </span>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <h2 className="font-display text-[28px] leading-[1.05] text-white drop-shadow-md sm:text-[36px]">{displayTitle}</h2>
                    <TaggedMembersBadge memory={memory} />
                  </div>
                  <p className="text-white/80 text-[11px] sm:text-xs font-semibold drop-shadow-sm">{memoryDate}</p>
                </div>

                {/* Thumbnail Strip */}
                {mediaList.length > 1 && activeMedia?.type !== "video" && (
                  <div className="relative z-20 px-6 pb-4 flex items-center gap-2 overflow-x-auto">
                    {mediaList.map((m, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveMediaIndex(idx)}
                        className={clsx(
                          "w-12 h-12 rounded-full overflow-hidden border-2 transition-all shrink-0 bg-ink-900 cursor-pointer",
                          activeMediaIndex === idx ? "border-brand-500 scale-105 shadow-md" : "border-white/40 opacity-70 hover:opacity-100"
                        )}
                      >
                        {m.type === "video" ? (
                          <div className="w-full h-full flex items-center justify-center bg-ink-950 text-white relative">
                            <Play size={14} fill="currentColor" />
                          </div>
                        ) : (
                          <img src={m.url} alt="thumbnail" className="w-full h-full object-cover" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WRITTEN JOURNAL HEADER */}
          {!isVoice && !hasMedia && (
            <div className="bg-white px-8 pt-8 pb-4 relative flex flex-col border-b border-ink-100">
              <button 
                onClick={handleClose}
                className="absolute top-6 right-6 w-9 h-9 flex items-center justify-center bg-ink-100 text-ink-500 hover:bg-ink-200 rounded-full transition-colors z-10 cursor-pointer"
                title="Close preview"
              >
                <X size={18} strokeWidth={2.5} />
              </button>

              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isMilestone ? 'bg-purple-100 text-purple-600' : 'bg-emerald-500/10 text-emerald-500'}`}>
                  {isMilestone ? <Award size={16} strokeWidth={2.5} /> : <FileText size={16} strokeWidth={2.5} />}
                </div>
                <span className={`text-xs font-semibold tracking-widest uppercase ${isMilestone ? 'text-purple-600' : 'text-emerald-500'}`}>
                  {isMilestone ? "MILESTONE MEMORY" : "WRITTEN JOURNAL"}
                </span>
                {memory?.deviceSource === "AI_GLASSES" && (
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-semibold border border-brand-200">
                    <Glasses size={12} aria-hidden="true" /> Glasses POV
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                <h2 className="font-display text-[34px] leading-[1.05] text-ink-900 sm:text-[44px]">{displayTitle}</h2>
                <TaggedMembersBadge memory={memory} />
              </div>
              <p className="text-ink-500 text-sm font-medium">{memoryDate}</p>
            </div>
          )}

          {/* --- BODY CONTENT & NESTED COMMENTS SECTION --- */}
          <div className="flex-1 overflow-y-auto flex flex-col md:flex-row bg-white">
            
            {/* Main Story Content / Inline Edit Form */}
            <div className="flex-1 p-6 sm:p-8 border-b md:border-b-0 md:border-r border-ink-100 flex flex-col justify-between space-y-6">
              <div>
                {isEditing ? (
                  <div className="space-y-4 animate-fade-in">
                    <h3 className="font-semibold text-ink-900 text-base mb-2">Edit Memory Details</h3>
                    <div>
                      <label className="block text-xs font-semibold text-ink-600 mb-1">Title</label>
                      <input 
                        type="text" 
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full border border-ink-200 rounded-xl px-3 py-2 text-sm font-medium text-ink-800 focus:outline-none focus:border-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink-600 mb-1">Description / Story</label>
                      <textarea 
                        rows={5}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full border border-ink-200 rounded-xl p-3 text-sm font-medium text-ink-800 focus:outline-none focus:border-brand-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-ink-600 mb-1">Mood</label>
                        <select 
                          value={editMood}
                          onChange={(e) => setEditMood(e.target.value)}
                          className="w-full border border-ink-200 rounded-xl p-2.5 text-xs font-semibold text-ink-800"
                        >
                          <option value="Reflective">Reflective</option>
                          <option value="Joyful">Joyful</option>
                          <option value="Nostalgic">Nostalgic</option>
                          <option value="Grateful">Grateful</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink-600 mb-1">Visibility</label>
                        <select 
                          value={editVisibility}
                          onChange={(e) => setEditVisibility(e.target.value)}
                          className="w-full border border-ink-200 rounded-xl p-2.5 text-xs font-semibold text-ink-800"
                        >
                          <option value="Private">Private</option>
                          <option value="Family">Family</option>
                          <option value="Public">Public</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                      <button 
                        onClick={() => setIsEditing(false)}
                        className="px-4 py-2 rounded-full border border-ink-200 text-ink-600 font-semibold text-xs hover:bg-ink-50"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleSaveEdit}
                        disabled={isSavingEdit}
                        className="px-5 py-2 rounded-full bg-brand-500 text-white font-semibold text-xs hover:bg-brand-600 flex items-center gap-1.5 shadow-sm"
                      >
                        {isSavingEdit ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save Changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3 className="font-semibold text-ink-900 flex items-center gap-2 mb-3 text-sm uppercase tracking-wider">
                      {isMilestone ? <Award size={16} className="text-purple-600" /> : <FileText size={16} className="text-brand-500" />} 
                      {isVoice ? "Transcript & Story" : isMilestone ? "Milestone Story" : "Memory Reflection"}
                    </h3>
                    <p className="text-ink-600 leading-relaxed text-[15px] whitespace-pre-wrap mb-6">
                      {displayDescription || (isVoice ? "Voice recording reflection captured on Spoken Odyssey." : "No written description provided for this memory.")}
                    </p>
                  </>
                )}
              </div>

              {/* --- FACEBOOK-STYLE COMMENTS & REPLIES (WITH EMOJI POP-OVER FOR ALL COMMENTS) --- */}
              <div className="pt-6 border-t border-ink-100">
                <div className="flex justify-between items-center mb-4">
                  <button 
                    onClick={() => setShowCommentsSection(!showCommentsSection)}
                    className="font-semibold text-ink-800 text-sm flex items-center gap-2 hover:text-brand-500 transition-colors cursor-pointer"
                  >
                    <MessageSquare size={16} className="text-brand-500" /> 
                    <span>Comments ({totalCommentsAndRepliesCount})</span>
                    {showCommentsSection ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  <span className="text-xs font-semibold text-ink-500">
                    {showCommentsSection ? "Click to hide" : "Click to view"}
                  </span>
                </div>

                {showCommentsSection && (
                  <div className="animate-fade-in space-y-4">
                    {/* Main Comment Input */}
                    <form onSubmit={handleAddComment} className="flex gap-2">
                      <input 
                        type="text" 
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Write a reflection or comment..."
                        className="flex-1 bg-ink-50 border border-ink-200 rounded-xl px-3.5 py-2 text-xs font-medium text-ink-800 focus:outline-none focus:border-brand-500 transition-all"
                      />
                      <button 
                        type="submit" 
                        disabled={isPostingComment || !commentInput.trim()}
                        className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-full text-xs font-semibold transition-all disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {isPostingComment ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Post
                      </button>
                    </form>

                    {/* Comments & Nested Replies List */}
                    <div className="space-y-4 pr-1">
                      {comments.length === 0 ? (
                        <p className="text-xs text-ink-500 italic py-2">No comments yet. Leave the first reflection!</p>
                      ) : (
                        comments.map((c) => {
                          const commentId = c.id || c._id;
                          const allReplies = flattenReplies(c.replies, c.author);
                          const hasReplies = allReplies.length > 0;
                          const isReplyingThis = activeReplyId === commentId;
                          const isShowReplies = !!expandedReplies[commentId];

                          const commentReactionMeta = REACTION_EMOJIS.find(r => r.id === c.userReaction);
                          const totalCommentReactions = countReactionsSafely(c.reactions);

                          return (
                            <div key={commentId} className="py-2.5 flex flex-col gap-1.5 border-b border-ink-100/90 last:border-none">
                              {/* Comment Header */}
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center font-semibold text-xs">
                                    {(c.author || c.user?.displayName || "U").charAt(0).toUpperCase()}
                                  </div>
                                  <span className="font-semibold text-xs text-ink-900">{c.author || c.user?.displayName || "Family Member"}</span>
                                </div>
                                <span className="text-[11px] text-ink-500 font-medium">{c.time || "Recent"}</span>
                              </div>

                              {/* Comment Text with Blue Mention Highlighting */}
                              <p className="text-xs text-ink-700 font-medium leading-relaxed pl-9">{renderTextWithMentions(c.text || c.content)}</p>

                              {/* Comment Action Bar with Emoji Pop-over */}
                              <div className="flex items-center gap-4 pl-9 text-[11px] font-semibold text-ink-500 pt-0.5">
                                
                                {/* Emoji Reaction Pop-over Trigger for Comment */}
                                <div className="relative">
                                  {activeCommentPickerId === commentId && (
                                    <div 
                                      className="absolute bottom-full mb-1.5 left-0 bg-white rounded-full p-1.5 shadow-xl border border-ink-200 flex items-center gap-1.5 z-40 animate-scale-up backdrop-blur-md"
                                      onMouseLeave={() => setActiveCommentPickerId(null)}
                                    >
                                      {REACTION_EMOJIS.map((r) => (
                                        <button
                                          key={r.id}
                                          type="button"
                                          onClick={() => handleReactToComment(commentId, r.id)}
                                          className="w-7 h-7 rounded-full hover:scale-125 transition-transform flex items-center justify-center text-base cursor-pointer hover:bg-ink-100"
                                          title={r.label}
                                        >
                                          {r.emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  <button 
                                    type="button"
                                    onMouseEnter={() => setActiveCommentPickerId(commentId)}
                                    onClick={() => setActiveCommentPickerId(activeCommentPickerId === commentId ? null : commentId)}
                                    className={clsx(
                                      "flex items-center gap-1 hover:text-brand-500 transition-colors cursor-pointer text-[11px] font-semibold",
                                      commentReactionMeta ? commentReactionMeta.color : "text-ink-500"
                                    )}
                                  >
                                    <span>{commentReactionMeta ? commentReactionMeta.emoji : "👍"}</span>
                                    <span>{commentReactionMeta ? commentReactionMeta.label : "React"}</span>
                                    {totalCommentReactions > 0 && <span className="text-[11px] opacity-75">({totalCommentReactions})</span>}
                                  </button>
                                </div>

                                <button 
                                  onClick={() => setActiveReplyId(isReplyingThis ? null : commentId)}
                                  className="flex items-center gap-1 hover:text-brand-500 transition-colors cursor-pointer"
                                >
                                  <Reply size={12} /> Reply
                                </button>

                                {hasReplies && (
                                  <button 
                                    onClick={() => toggleExpandReplies(commentId)}
                                    className="text-brand-500 hover:underline cursor-pointer ml-auto"
                                  >
                                    {isShowReplies ? `Hide ${allReplies.length} replies` : `Show ${allReplies.length} replies`}
                                  </button>
                                )}
                              </div>

                              {/* Inline Reply Input for Top-Level Comment */}
                              {isReplyingThis && (
                                <form onSubmit={(e) => handleAddReply(e, commentId, null, c.author)} className="flex gap-2 mt-2 pl-9 animate-fade-in">
                                  <input 
                                    type="text" 
                                    value={replyInput}
                                    onChange={(e) => setReplyInput(e.target.value)}
                                    placeholder={`Reply to ${c.author || 'comment'}...`}
                                    className="flex-1 bg-white border border-ink-200 rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-brand-500"
                                    autoFocus
                                  />
                                  <button 
                                    type="submit" 
                                    disabled={isPostingReply || !replyInput.trim()}
                                    className="bg-brand-500 text-white px-3 py-1.5 rounded-full text-xs font-semibold transition-all disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                                  >
                                    {isPostingReply ? <Loader2 size={12} className="animate-spin" /> : "Reply"}
                                  </button>
                                </form>
                              )}

                              {/* Nested Replies Stream (Simple, Background-Free with Indented Thread Line) */}
                              {hasReplies && isShowReplies && (
                                <div className="mt-2 pl-6 space-y-2 border-l-2 border-brand-500/30 ml-3">
                                  {allReplies.map((r) => {
                                    const replyId = r.id || r._id;
                                    const isReplyingReply = activeReplyId === replyId;
                                    const replyReactionMeta = REACTION_EMOJIS.find(em => em.id === r.userReaction);
                                    const totalReplyReactions = countReactionsSafely(r.reactions);
                                    const isSub = r.isSubReply;

                                    return (
                                      <div 
                                        key={replyId} 
                                        className={clsx(
                                          "flex flex-col gap-1 py-1.5 transition-all pl-2",
                                          isSub ? "ml-3 border-l-2 border-l-brand-500/50" : ""
                                        )}
                                      >
                                        <div className="flex justify-between items-center">
                                          <span className="font-semibold text-[11px] text-ink-900">{r.author || "User"}</span>
                                          <span className="text-[11px] text-ink-500 font-medium">{r.time || "Recent"}</span>
                                        </div>

                                        {/* Reply Text with Blue Mention Highlighting */}
                                        <p className="text-[11px] text-ink-600 font-medium">{renderTextWithMentions(r.text)}</p>

                                        {/* Action Bar for Reply (Multi-Emoji React & Reply to Reply) */}
                                        <div className="flex items-center gap-3 text-[11px] font-semibold text-ink-500 pt-0.5">
                                          
                                          {/* Emoji Reaction Pop-over Trigger for Reply */}
                                          <div className="relative">
                                            {activeCommentPickerId === replyId && (
                                              <div 
                                                className="absolute bottom-full mb-1.5 left-0 bg-white rounded-full p-1.5 shadow-xl border border-ink-200 flex items-center gap-1.5 z-40 animate-scale-up backdrop-blur-md"
                                                onMouseLeave={() => setActiveCommentPickerId(null)}
                                              >
                                                {REACTION_EMOJIS.map((em) => (
                                                  <button
                                                    key={em.id}
                                                    type="button"
                                                    onClick={() => handleReactToComment(replyId, em.id)}
                                                    className="w-6 h-6 rounded-full hover:scale-125 transition-transform flex items-center justify-center text-sm cursor-pointer hover:bg-ink-100"
                                                    title={em.label}
                                                  >
                                                    {em.emoji}
                                                  </button>
                                                ))}
                                              </div>
                                            )}

                                            <button 
                                              type="button"
                                              onMouseEnter={() => setActiveCommentPickerId(replyId)}
                                              onClick={() => setActiveCommentPickerId(activeCommentPickerId === replyId ? null : replyId)}
                                              className={clsx(
                                                "flex items-center gap-1 hover:text-brand-500 transition-colors cursor-pointer text-[11px] font-semibold",
                                                replyReactionMeta ? replyReactionMeta.color : "text-ink-500"
                                              )}
                                            >
                                              <span>{replyReactionMeta ? replyReactionMeta.emoji : "👍"}</span>
                                              <span>{replyReactionMeta ? replyReactionMeta.label : "React"}</span>
                                              {totalReplyReactions > 0 && <span className="text-[11px] opacity-75">({totalReplyReactions})</span>}
                                            </button>
                                          </div>

                                          <button 
                                            onClick={() => setActiveReplyId(isReplyingReply ? null : replyId)}
                                            className="flex items-center gap-1 hover:text-brand-500 transition-colors cursor-pointer text-brand-500"
                                          >
                                            <Reply size={11} /> Reply
                                          </button>
                                        </div>

                                        {/* Inline Reply Input for Reply to Reply */}
                                        {isReplyingReply && (
                                          <form onSubmit={(e) => handleAddReply(e, commentId, replyId, r.author)} className="flex gap-2 mt-1 animate-fade-in">
                                            <input 
                                              type="text" 
                                              value={replyInput}
                                              onChange={(e) => setReplyInput(e.target.value)}
                                              placeholder={`Reply to @${r.author || 'user'}...`}
                                              className="flex-1 bg-ink-50 border border-ink-200 rounded-xl px-2.5 py-1 text-[11px] font-medium focus:outline-none focus:border-brand-500"
                                              autoFocus
                                            />
                                            <button 
                                              type="submit" 
                                              disabled={isPostingReply || !replyInput.trim()}
                                              className="bg-brand-500 text-white px-3 py-1 rounded-full text-[11px] font-semibold transition-all disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                                            >
                                              {isPostingReply ? <Loader2 size={11} className="animate-spin" /> : "Reply"}
                                            </button>
                                          </form>
                                        )}

                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

            </div>

            {/* Details Sidebar (Right) */}
            <div className="w-full md:w-[320px] p-6 sm:p-8 bg-ink-50/70 flex flex-col justify-between shrink-0 border-t md:border-t-0 md:border-l border-ink-100">
              <div className="space-y-4">
                <h4 className="text-[11px] font-semibold tracking-widest text-ink-500 uppercase">MEMORY DETAILS</h4>
                
                {memory?.deviceSource === "AI_GLASSES" && (
                  <div className="p-3.5 bg-brand-50/90 border border-brand-200/80 rounded-2xl space-y-1.5 shadow-xs">
                    <div className="flex items-center gap-1.5 text-brand-700">
                      <Glasses size={14} aria-hidden="true" />
                      <p className="text-[11px] font-semibold uppercase tracking-wider">HARDWARE PROVENANCE</p>
                    </div>
                    <p className="text-xs font-semibold text-ink-900">Spoken Odyssey AI Glasses</p>
                    {memory.deviceIdentifier && (
                      <p className="text-[11px] text-ink-500 font-mono truncate">ID: {memory.deviceIdentifier}</p>
                    )}
                    <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-white text-brand-700 rounded-md border border-brand-200">
                      Hands-free POV Capture
                    </span>
                  </div>
                )}
                
                <div className="flex items-center gap-3">
                  <Calendar size={18} className="text-ink-500 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">DATE</p>
                    <p className="text-sm font-semibold text-ink-800">{memoryDate}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Smile size={18} className="text-amber-500 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">MOOD</p>
                    <p className="text-sm font-semibold text-ink-800">{memory.mood || "Reflective"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {privacyStr === "Family" ? <Users size={18} className="text-blue-500 shrink-0" /> :
                   privacyStr === "Public" ? <Globe size={18} className="text-emerald-500 shrink-0" /> :
                   <Lock size={18} className="text-ink-500 shrink-0" />}
                  <div>
                    <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">VISIBILITY</p>
                    <p className="text-sm font-semibold text-ink-800">{privacyStr}</p>
                  </div>
                </div>

                {memory.duration && (
                  <div className="flex items-center gap-3">
                    <Clock size={18} className="text-ink-500 shrink-0" />
                    <div>
                      <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">DURATION</p>
                      <p className="text-sm font-semibold text-ink-800">{memory.duration}</p>
                    </div>
                  </div>
                )}

                {hasMedia && (
                  <div className="flex items-center gap-3">
                    <ImageIcon size={18} className="text-ink-500 shrink-0" />
                    <div>
                      <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">ATTACHED MEDIA</p>
                      <p className="text-sm font-semibold text-ink-800">{mediaList.length} Photo / Video(s)</p>
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Bookmark size={12}/> TAGS</p>
                  <div className="flex flex-wrap gap-1.5">
                    {displayTags.map((tag, idx) => {
                      const tagStr = String(tag || "").toLowerCase().replace('#', '');
                      return (
                        <span key={idx} className="px-3 py-1 bg-brand-50 text-brand-500 rounded-full text-[11px] font-semibold">
                          #{tagStr}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Family Story Layers (Multi-Contributor Perspectives) */}
              <div className="mt-6 p-4 rounded-2xl border border-brand-200/80 bg-brand-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-brand-500">
                    <Sparkles size={15} />
                    <span className="text-[11px] font-semibold tracking-widest uppercase">STORY LAYERS ({storyLayers.length})</span>
                  </div>
                  
                  {!isAddingLayer && (
                    <button
                      onClick={() => setIsAddingLayer(true)}
                      className="px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded-lg text-[11px] font-semibold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>Add Perspective</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-ink-500 font-medium leading-tight">
                  Family members can attach voice audio or notes to share their perspective on this memory.
                </p>

                {/* Add Story Layer Form */}
                {isAddingLayer && (
                  <form onSubmit={handleAddStoryLayer} className="p-3 bg-white rounded-xl border border-brand-200 space-y-2.5">
                    <textarea
                      rows={2}
                      value={layerText}
                      onChange={(e) => setLayerText(e.target.value)}
                      placeholder="Share your story perspective or record voice below..."
                      className="w-full p-2.5 rounded-lg border border-ink-200 text-xs font-medium focus:ring-2 focus:ring-brand-500 focus:outline-none resize-none"
                    />

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        {isRecordingLayer ? (
                          <div className="flex items-center gap-1.5 px-2 py-1 bg-red-50 text-red-600 rounded-md text-[11px] font-semibold border border-red-200">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                            <span>{Math.floor(layerRecordSecs / 60)}:{(layerRecordSecs % 60) < 10 ? '0' : ''}{layerRecordSecs % 60}</span>
                            <button
                              type="button"
                              onClick={stopLayerRecording}
                              className="px-2 py-0.5 bg-red-600 text-white rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Stop
                            </button>
                          </div>
                        ) : layerAudioUrl ? (
                          <div className="flex items-center gap-1">
                            <audio src={layerAudioUrl} controls className="h-7 max-w-[130px]" />
                            <button aria-label="Delete"
                              type="button"
                              onClick={cancelLayerRecording}
                              className="p-1 text-ink-500 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={startLayerRecording}
                            className="px-2.5 py-1.5 bg-brand-50 text-brand-500 hover:bg-brand-100 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer border border-ink-200"
                          >
                            <Mic size={13} />
                            <span>Voice</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingLayer(false);
                            cancelLayerRecording();
                          }}
                          className="px-2.5 py-1.5 text-ink-500 hover:text-ink-600 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmittingLayer || (!layerText.trim() && !layerAudioBlob && !layerAudioUrl)}
                          className="px-3 py-1.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1"
                        >
                          {isSubmittingLayer ? <Loader2 size={12} className="animate-spin" /> : "Attach"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Story Layers Cards Stream */}
                {storyLayers.length > 0 && (
                  <div className="space-y-2 pt-1 max-h-48 overflow-y-auto hide-scrollbar">
                    {storyLayers.map((layer) => {
                      const authorAvatar = layer.author?.photoURL || layer.author?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(layer.author?.displayName || layer.author?.name || "Member")}&background=4A3AFF&color=fff`;
                      const authorName = layer.author?.displayName || layer.author?.name || "Family Member";

                      return (
                        <div key={layer.id} className="p-2.5 bg-white rounded-xl border border-ink-100 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <img src={authorAvatar} alt={authorName} className="w-5 h-5 rounded-full object-cover border border-white" />
                              <span className="font-semibold text-[11px] text-ink-900">{authorName}</span>
                            </div>
                            <span className="text-[11px] text-ink-500">{new Date(layer.createdAt).toLocaleDateString()}</span>
                          </div>

                          {layer.text && (
                            <p className="text-[11px] text-ink-700 font-medium leading-snug">
                              {layer.text}
                            </p>
                          )}

                          {(layer.audioUrl || layer.audioKey) && (
                            <div className="pt-1">
                              <VoicePlayer memory={{ mediaUrl: layer.audioUrl || layer.audioKey, title: `${authorName}'s Perspective` }} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* AI Reflection Box attached directly to Details */}
              <div className="mt-6 p-4 rounded-2xl border border-[#D5DDFF] bg-brand-50 shadow-xs">
                <div className="flex items-center gap-2 mb-1.5 text-brand-500">
                  <Sparkles size={16} strokeWidth={2.5}/>
                  <span className="text-[11px] font-semibold tracking-widest uppercase">AI Insights</span>
                </div>
                <p className="text-xs text-ink-700 leading-relaxed font-medium">
                  This story captures meaningful moments of your personal journey preserved in your Odyssey archive.
                </p>
              </div>
              
            </div>
          </div>

          {/* --- FOOTER SECTION WITH ACTIONS --- */}
          <div className="flex items-center justify-between gap-3 border-t border-ink-100 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-4">
            
            {/* Facebook-Style Floating Reaction Picker */}
            <div className="relative">
              
              {/* Floating Reaction Emoji Picker Pop-over */}
              {isReactionPickerOpen && (
                <div 
                  className="absolute bottom-full mb-3 left-0 bg-white rounded-full p-2 shadow-2xl border border-ink-200/80 flex items-center gap-2 animate-scale-up z-50 backdrop-blur-md"
                  onMouseLeave={() => setIsReactionPickerOpen(false)}
                >
                  {REACTION_EMOJIS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => handleSelectReaction(r.id)}
                      className="w-9 h-9 rounded-full hover:scale-125 transition-transform flex items-center justify-center text-xl cursor-pointer hover:bg-ink-100"
                      title={r.label}
                    >
                      {r.emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Main Reaction Trigger Button */}
              <button 
                onMouseEnter={() => setIsReactionPickerOpen(true)}
                onClick={() => setIsReactionPickerOpen(!isReactionPickerOpen)}
                className={clsx(
                  "flex h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-all shadow-xs cursor-pointer sm:px-4",
                  activeReactionMeta 
                    ? activeReactionMeta.bg 
                    : "border-ink-200 text-ink-700 hover:bg-ink-50"
                )}
              >
                <span className="text-sm">{activeReactionMeta ? activeReactionMeta.emoji : "❤️"}</span>
                <span>{activeReactionMeta ? activeReactionMeta.label : "React"}</span>
                <span className="bg-black/10 px-2 py-0.5 rounded-full text-[11px]">{totalReactionsCount}</span>
              </button>

            </div>

            {/* Functional Action Buttons */}
            {/* Icon-only on phones, labelled from tablet up */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              <button type="button" onClick={handleShare} aria-label="Share memory" className={FOOTER_ACTION}>
                <Share2 size={16} className="text-brand-500" /> <span className="hidden sm:inline">Share</span>
              </button>

              <button type="button" onClick={handleDownload} aria-label="Download memory" className={FOOTER_ACTION}>
                <Download size={16} /> <span className="hidden sm:inline">Download</span>
              </button>

              {isOwner && (
                <>
                  <button type="button" onClick={handleStartEdit} aria-label="Edit memory" className={FOOTER_ACTION}>
                    <Edit2 size={16} /> <span className="hidden sm:inline">Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDeleteConfirmOpen(true)}
                    aria-label="Delete memory"
                    className={clsx(FOOTER_ACTION, "border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50")}
                  >
                    <Trash2 size={16} /> <span className="hidden sm:inline">Delete</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="ml-1 hidden h-10 items-center rounded-full bg-ink-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-ink-800 md:flex"
              >
                Close
              </button>
            </div>

          </div>

        </div>
      </div>

      {/* --- CUSTOM SHARE MODAL POPUP --- */}
      {isShareModalOpen && (
        <div 
          className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsShareModalOpen(false)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-ink-100 flex flex-col relative animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <button aria-label="Close" 
              onClick={() => setIsShareModalOpen(false)}
              className="absolute top-5 right-5 h-10 w-10 rounded-full bg-ink-100 text-ink-500 hover:bg-ink-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-500 flex items-center justify-center font-semibold shrink-0">
                <Share2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-ink-900">Share Memory</h3>
                <p className="text-xs text-ink-500 font-medium">Share "{memory.title}" with friends & family</p>
              </div>
            </div>

            {/* Copy Link Input */}
            <div className="mb-6">
              <label className="block text-xs font-semibold text-ink-500 uppercase tracking-wider mb-1.5">Direct Memory Link</label>
              <div className="flex items-center gap-2 bg-ink-50 border border-ink-200 rounded-2xl p-1.5 pl-3">
                <input 
                  type="text" 
                  readOnly 
                  value={getShareUrl()} 
                  className="flex-1 bg-transparent text-xs font-medium text-ink-700 outline-none select-all truncate"
                />
                <button 
                  onClick={handleCopyLink}
                  className={clsx(
                    "px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs",
                    isCopied ? "bg-emerald-500 text-white" : "bg-brand-500 hover:bg-brand-600 text-white"
                  )}
                >
                  {isCopied ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy Link</>}
                </button>
              </div>
            </div>

            {/* External Social Share Buttons */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2.5">Share Externally</label>
              <div className="grid grid-cols-5 gap-2 text-center">
                <button 
                  onClick={() => handleExternalShare("whatsapp")}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all cursor-pointer"
                  title="Share to WhatsApp"
                >
                  <MessageCircle size={22} />
                  <span className="text-[11px] font-semibold">WhatsApp</span>
                </button>

                <button 
                  onClick={() => handleExternalShare("facebook")}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-brand-50 text-brand-600 hover:bg-brand-100 transition-all cursor-pointer"
                  title="Share to Facebook"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  <span className="text-[11px] font-semibold">Facebook</span>
                </button>

                <button 
                  onClick={() => handleExternalShare("twitter")}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-sky-50 text-sky-600 hover:bg-sky-100 transition-all cursor-pointer"
                  title="Share to X / Twitter"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                  <span className="text-[11px] font-semibold">Twitter</span>
                </button>

                <button 
                  onClick={() => handleExternalShare("linkedin")}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-brand-50 text-brand-600 hover:bg-brand-100 transition-all cursor-pointer"
                  title="Share to LinkedIn"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>
                  <span className="text-[11px] font-semibold">LinkedIn</span>
                </button>

                <button 
                  onClick={() => handleExternalShare("email")}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-ink-100 text-ink-700 hover:bg-ink-200 transition-all cursor-pointer"
                  title="Share via Email"
                >
                  <Mail size={22} />
                  <span className="text-[11px] font-semibold">Email</span>
                </button>
              </div>
            </div>

            {/* Native Share button for Mobile */}
            {typeof navigator !== "undefined" && navigator.share && (
              <button 
                onClick={handleNativeShare}
                className="w-full py-3 rounded-full border border-ink-200 text-ink-700 font-semibold text-xs hover:bg-ink-50 transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
              >
                <ExternalLink size={15} /> More Sharing Options
              </button>
            )}

          </div>
        </div>
      )}

      {/* --- CUSTOM DELETE CONFIRMATION POPUP MODAL --- */}
      {isDeleteConfirmOpen && (
        <div 
          className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsDeleteConfirmOpen(false)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-ink-100 flex flex-col items-center text-center animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4 shadow-inner">
              <AlertTriangle size={28} strokeWidth={2.5} />
            </div>

            <h3 className="text-xl font-semibold text-ink-900 mb-2">Delete Memory?</h3>
            <p className="text-ink-500 text-sm font-medium leading-relaxed mb-6">
              Are you sure you want to delete <span className="font-semibold text-ink-800">"{memory.title}"</span>? This memory will be permanently removed from your Odyssey archive.
            </p>

            <div className="flex gap-3 w-full">
              <button
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="flex-1 py-3 rounded-full border border-ink-200 text-ink-700 font-semibold text-sm hover:bg-ink-50 transition-all cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-full bg-red-600 text-white font-semibold text-sm hover:bg-red-700 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
              >
                {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                <span>Yes, Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- FULLSCREEN LIGHTBOX MODAL FOR IMAGES/VIDEOS --- */}
      {isLightboxOpen && activeMedia && (
        <div 
          className="fixed inset-0 z-[150] bg-black/90 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-8 animate-fade-in"
          onClick={() => setIsLightboxOpen(false)}
        >
          {/* Lightbox Top Header */}
          <div className="w-full flex items-center justify-between text-white z-10">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-sm">{memory.title}</span>
              {mediaList.length > 1 && activeMedia?.type !== "video" && (
                <span className="text-xs bg-white/20 px-3 py-1 rounded-full backdrop-blur-md">
                  {activeMediaIndex + 1} / {mediaList.length}
                </span>
              )}
            </div>
            <button 
              onClick={() => setIsLightboxOpen(false)}
              className="w-10 h-10 rounded-full bg-white/20 hover:bg-white text-white hover:text-black flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
              title="Close full screen"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          </div>

          {/* Lightbox Media Content */}
          <div 
            className="flex-1 w-full max-w-5xl flex items-center justify-center my-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {mediaList.length > 1 && activeMedia?.type !== "video" && (
              <button aria-label="Previous" 
                onClick={prevMedia}
                className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/60 hover:bg-black text-white rounded-full flex items-center justify-center backdrop-blur-md transition-all shadow-xl z-20 cursor-pointer"
              >
                <ChevronLeft size={28} />
              </button>
            )}

            {activeMedia.type === "video" ? (
              <div className="relative w-full max-w-6xl h-[78vh] bg-black rounded-2xl overflow-hidden shadow-2xl">
                <VideoPlayer
                  src={activeMedia.url}
                  poster={activeMedia.poster}
                  title={memory.title}
                  onNext={mediaList.length > 1 ? nextMedia : undefined}
                  onPrev={mediaList.length > 1 ? prevMedia : undefined}
                  hasNext={mediaList.length > 1 && activeMediaIndex < mediaList.length - 1}
                  hasPrev={mediaList.length > 1 && activeMediaIndex > 0}
                />
              </div>
            ) : brokenImages[activeMedia.url] ? (
              <div className="w-80 h-80 rounded-3xl bg-ink-900 border border-ink-800 flex flex-col items-center justify-center text-ink-500 p-6 text-center shadow-2xl">
                <ImageIcon size={54} className="mb-3 text-brand-300" />
                <span className="font-semibold text-base text-ink-200">{memory.title}</span>
                <span className="text-xs text-ink-500 mt-1">Image preview unavailable</span>
              </div>
            ) : (
              <img 
                src={activeMedia.url} 
                alt={memory.title || "Photo memory"} 
                onError={() => setBrokenImages(prev => ({ ...prev, [activeMedia.url]: true }))}
                className="max-h-[80vh] max-w-full object-contain rounded-2xl shadow-2xl" 
              />
            )}

            {mediaList.length > 1 && activeMedia?.type !== "video" && (
              <button aria-label="Next" 
                onClick={nextMedia}
                className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/60 hover:bg-black text-white rounded-full flex items-center justify-center backdrop-blur-md transition-all shadow-xl z-20 cursor-pointer"
              >
                <ChevronRight size={28} />
              </button>
            )}
          </div>

          {/* Lightbox Thumbnail Strip */}
          {mediaList.length > 1 && activeMedia?.type !== "video" && (
            <div className="flex items-center gap-2 overflow-x-auto py-2 z-10" onClick={(e) => e.stopPropagation()}>
              {mediaList.map((m, idx) => (
                <button
                  key={idx}
                  onClick={() => { setIsPlayingVideo(false); setActiveMediaIndex(idx); }}
                  className={clsx(
                    "w-12 h-12 rounded-full overflow-hidden border-2 transition-all shrink-0 bg-ink-900 cursor-pointer",
                    activeMediaIndex === idx ? "border-brand-500 scale-110" : "border-white/30 opacity-60 hover:opacity-100"
                  )}
                >
                  {m.type === "video" ? (
                    <div className="w-full h-full flex items-center justify-center bg-ink-950 text-white">
                      <Play size={14} fill="currentColor" />
                    </div>
                  ) : (
                    <img src={m.url} alt="thumb" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function MemoryViewModal() {
  return (
    <ModalErrorBoundary>
      <MemoryViewModalContent />
    </ModalErrorBoundary>
  );
}
