"use client";

import { useState, useEffect, useRef } from "react";
import { X, Mic, PenTool, Image as ImageIcon, Award, Check, Lock, Users, Globe, Smile, Frown, Heart, Cloud, Clock, Eye, Zap, ArrowLeft, ArrowRight, AlertCircle, Star, Upload, Loader2, Play, Pause, Square, RotateCcw, Volume2 } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/context/AuthProvider";
import { createMemoryOnBackend } from "@/services/backend";
import UserTagPicker from "@/components/ui/UserTagPicker";
import { toast } from "@/components/ui/Toast";

// Step 1 options: one source of truth for the memory-type picker.
const MEMORY_TYPES = [
  { id: "voice", title: "Voice recording", description: "Tell your story in your own voice", icon: Mic, tile: "bg-ink-900 text-white" },
  { id: "written", title: "Written journal", description: "Write your thoughts and memories", icon: PenTool, tile: "bg-emerald-50 text-emerald-600" },
  { id: "visual", title: "Photos & videos", description: "Upload the moments you captured", icon: ImageIcon, tile: "bg-blue-50 text-blue-600" },
  { id: "milestone", title: "Life milestone", description: "Mark a significant moment in your life", icon: Award, tile: "bg-amber-50 text-amber-600" },
];

const MOODS = [
  { label: "Happy", icon: Smile },
  { label: "Peaceful", icon: Cloud },
  { label: "Grateful", icon: Heart },
  { label: "Nostalgic", icon: Clock },
  { label: "Reflective", icon: Eye },
  { label: "Proud", icon: Award },
  { label: "Sad", icon: Frown },
  { label: "Excited", icon: Zap },
];

export default function PublishWizard() {
  const { firebaseUser, getToken} = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [memoryType, setMemoryType] = useState(""); // "voice", "written", "visual", "milestone"
  const [title, setTitle] = useState("");
  const [mood, setMood] = useState("");
  const [visibility, setVisibility] = useState("Private");
  const [tags, setTags] = useState(""); // Simple string for now
  const [taggedUsers, setTaggedUsers] = useState([]);
  const [shares, setShares] = useState({ family: true, friends: true, self: false });
  
  // Voice Recording & Playback States
  const [recordingState, setRecordingState] = useState("idle"); // "idle" | "recording" | "paused" | "stopped"
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1); // 1, 1.25, 1.5, 1.75, 2
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const audioFileInputRef = useRef(null);

  const handleAudioFileUpload = (e) => {
    setValidationError("");
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.type?.toLowerCase() || "";
    const fileName = file.name?.toLowerCase() || "";
    const isAudio = fileType.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i.test(fileName);

    if (!isAudio) {
      setValidationError("Please select a valid audio file (MP3, M4A, WAV, AAC, etc.).");
      return;
    }

    if (file.size > 120 * 1024 * 1024) {
      setValidationError("Audio file exceeds the 120MB size limit.");
      return;
    }

    setAudioBlob(file);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setRecordingState("stopped");
  };
  
  // Written specific state
  const [writtenContent, setWrittenContent] = useState("");

  // Milestone specific state
  const [significance, setSignificance] = useState(0);
  const [lifeChapter, setLifeChapter] = useState("");

  // Visual specific state
  const [visualFiles, setVisualFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Publish & Validation state
  const [isPublishing, setIsPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [validationError, setValidationError] = useState("");

  // Time Capsule state
  const [isTimeCapsule, setIsTimeCapsule] = useState(false);
  const [capsuleUnlockAt, setCapsuleUnlockAt] = useState("");

  // Voice recording handlers using MediaRecorder API
  const startRecording = async () => {
    setValidationError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setRecordingState("recording");

      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Microphone access error:", err);
      toast.error("Could not access microphone. Please enable microphone permissions in your browser.");
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && recordingState === "recording") {
      mediaRecorderRef.current.pause();
      setRecordingState("paused");
      clearInterval(recordingTimerRef.current);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && recordingState === "paused") {
      mediaRecorderRef.current.resume();
      setRecordingState("recording");
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && (recordingState === "recording" || recordingState === "paused")) {
      mediaRecorderRef.current.stop();
      setRecordingState("stopped");
      clearInterval(recordingTimerRef.current);
    }
  };

  const resetRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch (e) {}
    }
    clearInterval(recordingTimerRef.current);
    setRecordingState("idle");
    setRecordingTime(0);
    setAudioBlob(null);
    setAudioUrl(null);
    setIsPlayingAudio(false);
    setAudioCurrentTime(0);
  };

  const togglePlayAudio = () => {
    if (!audioPlayerRef.current) return;
    if (isPlayingAudio) {
      audioPlayerRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioPlayerRef.current.playbackRate = playbackSpeed;
      audioPlayerRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = speed;
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    setValidationError("");
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setVisualFiles((prev) => [...prev, ...Array.from(e.dataTransfer.files)]);
    }
  };
  const handleFileSelect = (e) => {
    setValidationError("");
    if (e.target.files && e.target.files.length > 0) {
      setVisualFiles((prev) => [...prev, ...Array.from(e.target.files)]);
    }
  };
  const removeFile = (indexToRemove) => {
    setVisualFiles((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const [preselectedAlbumId, setPreselectedAlbumId] = useState("");

  useEffect(() => {
    const handleOpen = (e) => {
      const albumIdFromEvent = e?.detail?.albumId || "";
      const visibilityFromEvent = e?.detail?.visibility || "Private";
      const initialType = String(e?.detail?.initialType || "").toLowerCase();
      // Shortcuts (e.g. the Home capture tiles) open straight on the matching form.
      const directType = {
        voice: "voice",
        audio: "voice",
        text: "written",
        written: "written",
        photo: "visual",
        video: "visual",
        visual: "visual",
        milestone: "milestone",
      }[initialType] || "";

      setPreselectedAlbumId(albumIdFromEvent);
      setStep(directType ? 2 : 1);
      setMemoryType(directType);
      setTitle("");
      setWrittenContent("");
      setMood("Reflective");
      setVisibility(visibilityFromEvent);
      setTags("");
      setVisualFiles([]);
      setValidationError("");
      resetRecording();
      setIsOpen(true);
    };
    window.addEventListener("openPublishModal", handleOpen);
    return () => window.removeEventListener("openPublishModal", handleOpen);
  }, []);

  if (!isOpen) return null;

  const handleClose = () => setIsOpen(false);

  const validateStep = (currentStep) => {
    setValidationError("");
    if (currentStep === 1 && !memoryType) {
      setValidationError("Please select a memory type to proceed.");
      return false;
    }
    if (currentStep === 2) {
      if (memoryType === "voice" && recordingState !== "stopped" && !audioBlob) {
        setValidationError("Please record your voice memory before proceeding.");
        return false;
      }
      if (memoryType === "visual" && visualFiles.length === 0) {
        setValidationError("Please add at least one photo or video.");
        return false;
      }
      if (memoryType === "written" && !writtenContent.trim()) {
        setValidationError("Please write your memory content before proceeding.");
        return false;
      }
    }
    if (currentStep === 3) {
      if (!title.trim()) {
        setValidationError("Memory title is required. Please give your memory a name.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(s + 1, 5));
    }
  };
  const handleBack = () => {
    setValidationError("");
    setStep((s) => Math.max(s - 1, 1));
  };

  const getStepTitle = () => {
    if (step === 1) return "Record a Memory";
    if (step === 2) return "Capture Content";
    if (step === 3) return "Add Details & Title";
    if (step === 4) return "Review & Publish";
    return "";
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink-950/55 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={step === 5 ? "Memory published" : getStepTitle()}
        className="relative flex max-h-[94dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl animate-scale-up sm:max-h-[90dvh] sm:min-h-[min(520px,90dvh)] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: title, step counter, close, and a segmented progress bar */}
        {step !== 5 && (
          <div className="border-b border-ink-900/[0.06] px-5 pb-4 pt-5 sm:px-8 sm:pt-7">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                  Step {step} of 4
                </p>
                <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-ink-900 sm:text-[22px]">
                  {getStepTitle()}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-500 transition hover:bg-ink-900/[0.05] hover:text-ink-900"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={clsx(
                    "h-1.5 rounded-full transition-colors duration-300",
                    s <= step ? "bg-brand-500" : "bg-ink-100"
                  )}
                />
              ))}
            </div>
          </div>
        )}

        {/* Validation Warning Alert */}
        {validationError && (
          <div role="alert" className="mx-5 mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-[13.5px] font-medium text-red-700 animate-shake sm:mx-8">
            <AlertCircle size={17} className="mt-px shrink-0 text-red-500" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Dynamic Step Content */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          
          {/* STEP 1: SELECT TYPE — rows on phones, 2x2 cards from tablet up */}
          {step === 1 && (
            <div className="animate-fade-in">
              <p className="mb-5 text-[15px] text-ink-500">What kind of memory would you like to capture?</p>
              <div role="radiogroup" aria-label="Memory type" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {MEMORY_TYPES.map((option) => {
                  const selected = memoryType === option.id;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => { setMemoryType(option.id); setValidationError(""); }}
                      className={clsx(
                        "group relative flex items-center gap-4 rounded-[20px] border p-4 text-left transition-all sm:flex-col sm:items-start sm:p-5",
                        selected
                          ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10"
                          : "border-ink-900/[0.08] bg-white hover:border-ink-900/20 hover:shadow-[var(--shadow-sm)]"
                      )}
                    >
                      <span className={clsx("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", option.tile)}>
                        <Icon size={22} strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0 flex-1 sm:mt-1">
                        <span className="block text-[15px] font-semibold text-ink-900">{option.title}</span>
                        <span className="mt-0.5 block text-[13.5px] leading-snug text-ink-500">{option.description}</span>
                      </span>
                      <span
                        className={clsx(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition sm:absolute sm:right-4 sm:top-4",
                          selected ? "border-brand-500 bg-brand-500 text-white" : "border-ink-200 text-transparent"
                        )}
                        aria-hidden="true"
                      >
                        <Check size={13} strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: CAPTURE (VOICE) */}
          {step === 2 && memoryType === "voice" && (
            <div className="animate-fade-in flex flex-col items-center justify-center h-full py-8">
              {recordingState === "idle" && (
                <>
                  <p className="text-ink-500 font-medium mb-6 text-center max-w-sm">
                    Record your story live using your microphone, or upload an existing audio file from your device.
                  </p>
                  
                  <div className="flex items-center justify-center gap-6 mb-8">
                    <div className="flex flex-col items-center">
                      <button 
                        onClick={startRecording}
                        className="w-20 h-20 rounded-full bg-brand-500 hover:bg-brand-600 text-white shadow-[0_8px_20px_-4px_rgba(74,58,255,0.4)] flex items-center justify-center transition-all mb-3 active:scale-95 cursor-pointer"
                        title="Start Recording"
                      >
                        <Mic size={32} strokeWidth={2.5} />
                      </button>
                      <span className="text-xs font-semibold text-ink-700">Record Voice</span>
                    </div>

                    <div className="text-ink-300 font-semibold text-xs uppercase tracking-wider">OR</div>

                    <div className="flex flex-col items-center">
                      <button
                        onClick={() => audioFileInputRef.current?.click()}
                        className="w-20 h-20 rounded-full border-2 border-brand-500 bg-brand-50/60 hover:bg-brand-100/80 text-brand-500 shadow-sm flex items-center justify-center transition-all mb-3 active:scale-95 cursor-pointer"
                        title="Upload Audio File"
                      >
                        <Upload size={28} strokeWidth={2.5} />
                      </button>
                      <span className="text-xs font-semibold text-brand-500">Upload Audio</span>
                    </div>

                    <input
                      ref={audioFileInputRef}
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.webm,.flac"
                      className="hidden"
                      onChange={handleAudioFileUpload}
                    />
                  </div>

                  <p className="text-ink-500 font-medium text-xs text-center">
                    Supports MP3, M4A, WAV, AAC, WebM, FLAC (up to 120MB)
                  </p>
                </>
              )}

              {(recordingState === "recording" || recordingState === "paused") && (
                <>
                  <p className="text-ink-500 font-medium mb-8">
                    {recordingState === "recording" ? "Recording in progress..." : "Recording paused"}
                  </p>
                  
                  <div className="flex items-center justify-center gap-1.5 h-10 mb-8 min-w-[220px]">
                    {[...Array(18)].map((_, i) => (
                      <div 
                        key={i} 
                        className={clsx(
                          "w-1.5 rounded-full transition-all duration-200",
                          recordingState === "recording" ? "bg-brand-500 animate-pulse" : "bg-amber-400"
                        )}
                        style={{ 
                          height: recordingState === "recording" ? `${Math.max(10, Math.random() * 45)}px` : "12px", 
                          animationDelay: `${i * 0.1}s` 
                        }}
                      />
                    ))}
                  </div>

                  <p aria-live="polite" className={clsx("mb-8 font-mono text-[44px] font-semibold tabular-nums tracking-tight transition-colors sm:text-[56px]", recordingState === "recording" ? "text-brand-500" : "text-amber-500")}>
                    {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')}
                  </p>
                  
                  <div className="flex items-center gap-4 mb-4">
                    {recordingState === "recording" ? (
                      <button 
                        onClick={pauseRecording}
                        className="w-14 h-14 rounded-full bg-amber-500 hover:bg-amber-600 text-white shadow-md flex items-center justify-center transition-all active:scale-95"
                        title="Pause Recording"
                      >
                        <Pause size={24} strokeWidth={2.5} />
                      </button>
                    ) : (
                      <button 
                        onClick={resumeRecording}
                        className="w-14 h-14 rounded-full bg-brand-500 hover:bg-brand-600 text-white shadow-md flex items-center justify-center transition-all active:scale-95"
                        title="Resume Recording"
                      >
                        <Play size={24} fill="currentColor" />
                      </button>
                    )}

                    <button 
                      onClick={stopRecording}
                      className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-md flex items-center justify-center transition-all active:scale-95"
                      title="Stop Recording"
                    >
                      <Square size={22} fill="currentColor" />
                    </button>
                  </div>

                  <p className="text-ink-500 font-medium text-xs">
                    {recordingState === "recording" ? "Tap pause or stop when finished" : "Tap play to resume or stop to complete"}
                  </p>
                </>
              )}

              {recordingState === "stopped" && audioUrl && (
                <div className="w-full max-w-md bg-white border border-ink-200/60 rounded-3xl p-6 shadow-md flex flex-col items-center">
                  <audio 
                    ref={audioPlayerRef} 
                    src={audioUrl} 
                    onEnded={() => setIsPlayingAudio(false)} 
                    onTimeUpdate={(e) => setAudioCurrentTime(e.target.currentTime)} 
                    onLoadedMetadata={(e) => setAudioDuration(e.target.duration)} 
                  />

                  <div className="flex items-center gap-2 text-emerald-500 font-semibold text-xs uppercase tracking-widest mb-4">
                    <Check size={14} strokeWidth={3} /> {audioBlob?.name ? `Audio File: ${audioBlob.name}` : "Recording Ready"}
                  </div>

                  <h2 className="mb-6 font-mono text-[26px] font-semibold tabular-nums text-ink-900 sm:text-[30px]">
                    {Math.floor(audioCurrentTime / 60)}:{(Math.floor(audioCurrentTime) % 60).toString().padStart(2, '0')} / {Math.floor((audioDuration || recordingTime) / 60)}:{(Math.floor(audioDuration || recordingTime) % 60).toString().padStart(2, '0')}
                  </h2>

                  {/* Dynamic Playback Waveform */}
                  <div className="w-full flex items-center gap-1 h-12 bg-brand-50 rounded-2xl px-4 mb-6 overflow-hidden">
                    {[...Array(24)].map((_, i) => (
                      <div 
                        key={i} 
                        className={clsx(
                          "flex-1 rounded-full transition-all duration-300",
                          (i / 24) <= (audioCurrentTime / (audioDuration || recordingTime || 1))
                            ? "bg-brand-500"
                            : "bg-ink-200"
                        )}
                        style={{ height: `${Math.max(20, (Math.sin(i) * 0.5 + 0.5) * 100)}%` }}
                      />
                    ))}
                  </div>

                  {/* Play & Speed Controls */}
                  <div className="flex items-center justify-between w-full mb-6 gap-4">
                    <button 
                      onClick={togglePlayAudio}
                      className="h-12 w-12 rounded-full bg-brand-500 hover:bg-brand-600 text-white flex items-center justify-center shadow-md transition-all active:scale-95 cursor-pointer"
                    >
                      {isPlayingAudio ? <Pause size={20} strokeWidth={2.5} /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
                    </button>

                    {/* Speed Selector (1x, 1.25x, 1.5x, 1.75x, 2x) */}
                    <div className="flex items-center gap-1.5 bg-ink-100 p-1.5 rounded-2xl">
                      {[1, 1.25, 1.5, 1.75, 2].map((spd) => (
                        <button
                          key={spd}
                          onClick={() => handleSpeedChange(spd)}
                          className={clsx(
                            "px-2.5 py-1 rounded-full text-xs font-semibold transition-all",
                            playbackSpeed === spd
                              ? "bg-brand-500 text-white shadow-xs"
                              : "text-ink-600 hover:text-ink-900"
                          )}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>

                    <button 
                      onClick={resetRecording}
                      className="h-10 w-10 rounded-full border border-ink-200 text-ink-500 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-all cursor-pointer"
                      title="Re-record Audio"
                    >
                      <RotateCcw size={16} />
                    </button>
                  </div>

                  <p className="text-ink-500 text-xs font-medium text-center">
                    Listen back or adjust playback speed. Click continue when ready.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: CAPTURE (WRITTEN) */}
          {step === 2 && memoryType === "written" && (
            <div className="animate-fade-in flex flex-col h-full">
              <div className="flex justify-between items-end mb-4">
                <p className="text-ink-500 font-medium text-[15px]">Write your memory freely — don&apos;t worry about perfection.</p>
                <span className="text-ink-500 text-xs font-semibold whitespace-nowrap">
                  {writtenContent.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <textarea 
                value={writtenContent}
                onChange={(e) => { setWrittenContent(e.target.value); setValidationError(""); }}
                className="flex-1 w-full border-2 border-brand-500 rounded-3xl p-6 text-ink-700 resize-none focus:outline-none focus:ring-4 focus:ring-brand-500/10 shadow-[0_4px_20px_-4px_rgba(74,58,255,0.08)] transition-all min-h-[240px]"
                placeholder="Start writing your memory here..."
              ></textarea>
            </div>
          )}

          {/* STEP 2: CAPTURE (VISUAL - PHOTOS & VIDEOS) */}
          {step === 2 && memoryType === "visual" && (
            <div className="animate-fade-in flex flex-col h-full py-2">
              <div 
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={clsx(
                  "w-full rounded-[32px] flex flex-col transition-all relative overflow-hidden",
                  visualFiles.length === 0 ? "h-full min-h-[280px] border-2 border-dashed flex-col items-center justify-center p-8 cursor-pointer" : "min-h-[120px] border-2 border-dashed p-6 items-center justify-center mb-6",
                  isDragging ? "border-brand-500 bg-brand-50 scale-[1.02]" : "border-ink-200 bg-white hover:border-brand-500 hover:bg-ink-50"
                )}
                onClick={() => visualFiles.length === 0 && fileInputRef.current?.click()}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileSelect} 
                  multiple 
                  accept="image/*,video/*,image/heic" 
                  className="hidden" 
                />
                
                {visualFiles.length === 0 ? (
                  <>
                    <div className="w-16 h-16 bg-brand-500 rounded-[18px] flex items-center justify-center text-white shadow-[0_8px_20px_-4px_rgba(74,58,255,0.4)] mb-6 transition-transform">
                      <ImageIcon size={32} strokeWidth={2.5} />
                    </div>
                    <h3 className="mb-2 text-[18px] font-semibold tracking-[-0.015em] text-ink-900">Drop photos or videos here</h3>
                    <p className="text-[15px] text-ink-500 font-medium mb-8">Upload multiple pictures and videos for your memory</p>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="flex h-11 items-center gap-2 rounded-full border border-brand-500/40 bg-white px-5 text-[14px] font-semibold text-brand-600 shadow-[var(--shadow-xs)] transition-all hover:bg-brand-50"
                    >
                      <Upload size={16} /> Browse photos & videos
                    </button>
                    <p className="mt-6 text-[12.5px] text-ink-500">JPG, PNG, HEIC, MP4 or WEBM</p>
                  </>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 bg-brand-50 text-brand-500 rounded-full flex items-center justify-center mb-3">
                      <Upload size={20} strokeWidth={2.5} />
                    </div>
                    <h3 className="text-sm font-semibold text-ink-900 mb-1">{visualFiles.length} file(s) selected</h3>
                    <p className="text-xs font-medium text-ink-500 mb-4">Click to add more photos or videos</p>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="px-4 py-2 rounded-full font-semibold text-brand-500 bg-brand-50 hover:bg-brand-100 transition-all text-xs flex items-center gap-2"
                    >
                      <Upload size={14} strokeWidth={3} /> Add More Files
                    </button>
                  </div>
                )}
              </div>

              {visualFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto pb-4 px-1">
                  {visualFiles.map((file, idx) => {
                    const isVideo = file.type?.startsWith('video/') || (typeof file === 'string' && file.match(/\.(mp4|webm|mov)$/i));
                    const previewUrl = typeof file === 'string' ? file : URL.createObjectURL(file);
                    return (
                      <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden group border border-ink-200 shadow-sm bg-ink-900">
                        {isVideo ? (
                          <div className="relative w-full h-full">
                            <video src={previewUrl} className="w-full h-full object-cover opacity-80" />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-md">
                                <Play size={20} fill="currentColor" className="ml-0.5" />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <img src={previewUrl} className="w-full h-full object-cover" alt="preview" />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button aria-label="Close" 
                            onClick={() => removeFile(idx)}
                            className="h-10 w-10 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-110"
                          >
                            <X size={16} strokeWidth={3} />
                          </button>
                        </div>
                        <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/60 backdrop-blur-md rounded-md text-[11px] font-semibold text-white uppercase tracking-wider">
                          {isVideo ? "Video" : "Photo"} #{idx + 1}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: CAPTURE (MILESTONE) */}
          {step === 2 && memoryType === "milestone" && (
            <div className="animate-fade-in space-y-8 py-2">
              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-2">Milestone Title</label>
                <input 
                  type="text" 
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setValidationError(""); }}
                  placeholder="e.g., Graduated College, Bought a House..."
                  className="w-full border border-ink-200 rounded-2xl px-4 py-3.5 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all font-medium text-ink-700 shadow-sm placeholder:font-normal"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-3 flex items-center">
                  Significance <span className="text-ink-500 ml-1">({significance}/5)</span>
                </label>
                <div className="flex gap-3">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button 
                      key={star}
                      onClick={() => setSignificance(star)}
                      className={clsx(
                        "w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all",
                        significance >= star 
                          ? "border-amber-500 text-amber-500 bg-amber-50" 
                          : "border-ink-100 text-ink-300 hover:border-ink-200"
                      )}
                    >
                      <Star size={24} fill={significance >= star ? "currentColor" : "none"} strokeWidth={significance >= star ? 0 : 2} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-3">Life Chapter</label>
                <div className="flex flex-wrap gap-2.5">
                  {["Early Childhood", "School Years", "Young Adult", "Career", "Family Life", "Later Years"].map((chapter) => (
                    <button
                      key={chapter}
                      onClick={() => setLifeChapter(chapter)}
                      className={clsx(
                        "px-4 py-2 rounded-full border text-[13px] font-semibold transition-all",
                        lifeChapter === chapter 
                          ? "border-brand-500 text-brand-500 bg-brand-50 shadow-sm" 
                          : "border-ink-200 bg-white text-ink-600 hover:border-ink-300"
                      )}
                    >
                      {chapter}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: DETAILS & REQUIRED TITLE */}
          {step === 3 && (
            <div className="animate-fade-in space-y-6">
              
              <div>
                <label className="block text-[13px] font-semibold text-ink-700 mb-2 flex items-center justify-between">
                  <span>Memory Title <span className="text-red-500">*</span></span>
                  <span className="text-ink-500 text-xs font-normal">Required</span>
                </label>
                <input 
                  type="text" 
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setValidationError(""); }}
                  placeholder="Give your memory a title (e.g., Summer Vacation, Family Reunion)..."
                  className={clsx(
                    "w-full border rounded-2xl px-4 py-3.5 focus:outline-none transition-all font-medium text-ink-800 shadow-sm",
                    validationError && !title.trim() 
                      ? "border-red-500 ring-2 ring-red-200 bg-red-50/20" 
                      : "border-ink-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  )}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-ink-700 mb-2 flex items-center justify-between">
                  <span>Description / Story</span>
                  <span className="text-ink-500 text-xs font-normal">Optional</span>
                </label>
                <textarea 
                  rows={3}
                  value={writtenContent}
                  onChange={(e) => setWrittenContent(e.target.value)}
                  placeholder={
                    memoryType === "visual" ? "Add a description or story for these photos & videos..." :
                    memoryType === "voice" ? "Add notes, story, or transcript for this voice recording..." :
                    memoryType === "milestone" ? "Describe why this milestone was significant..." :
                    "Write your memory reflection..."
                  }
                  className="w-full border border-ink-200 rounded-2xl p-4 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all font-medium text-ink-800 shadow-sm text-sm resize-none"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-3">Mood</label>
                <div className="flex flex-wrap gap-2.5">
                  {MOODS.map((m) => (
                    <button
                      key={m.label}
                      onClick={() => setMood(m.label)}
                      className={clsx(
                        "flex items-center gap-2 px-4 py-2 rounded-full border text-[13px] font-semibold transition-all",
                        mood === m.label 
                          ? "border-brand-500 bg-white text-ink-900 shadow-sm ring-1 ring-brand-500" 
                          : "border-ink-200 bg-white text-ink-600 hover:border-ink-300"
                      )}
                    >
                      <m.icon size={16} strokeWidth={2.5} />
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-3">Visibility</label>
                <div role="radiogroup" aria-label="Visibility" className="grid grid-cols-3 gap-2 sm:gap-3">
                  {[
                    { id: "Private", icon: Lock, label: "Private", sub: "Only you" },
                    { id: "Family", icon: Users, label: "Family", sub: "Your circle" },
                    { id: "Public", icon: Globe, label: "Public", sub: "Everyone" },
                  ].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={visibility === v.id}
                      onClick={() => setVisibility(v.id)}
                      className={clsx(
                        "flex flex-col items-center justify-center rounded-[18px] border px-2 py-3.5 text-center transition-all sm:p-4",
                        visibility === v.id 
                          ? "border-brand-500 bg-brand-50 text-brand-500 ring-4 ring-brand-500/10" 
                          : "border-ink-900/[0.08] bg-white text-ink-500 hover:border-ink-900/20"
                      )}
                    >
                      <v.icon size={20} strokeWidth={2} className="mb-2" />
                      <span className="mb-0.5 text-[14px] font-semibold text-ink-900 sm:text-[15px]">{v.label}</span>
                      <span className="text-[12px] text-ink-500">{v.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Capsule Controls */}
              <div className="p-4 rounded-2xl border border-brand-200 bg-brand-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-brand-500 text-white flex items-center justify-center font-semibold">
                      <Lock size={16} />
                    </div>
                    <div>
                      <h4 className="font-semibold text-xs text-ink-900">Seal as Time Capsule</h4>
                      <p className="text-[11px] text-ink-500 font-medium">Keep memory sealed in vault until a future date</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isTimeCapsule}
                    onChange={(e) => setIsTimeCapsule(e.target.checked)}
                    className="w-5 h-5 rounded border-ink-300 text-brand-500 focus:ring-brand-500 cursor-pointer"
                  />
                </div>

                {isTimeCapsule && (
                  <div className="pt-2 border-t border-brand-100">
                    <label className="block text-[11px] font-semibold text-ink-700 mb-1">
                      Unlock Date & Time (UTC/Server Enforced)
                    </label>
                    <input
                      type="datetime-local"
                      value={capsuleUnlockAt}
                      onChange={(e) => setCapsuleUnlockAt(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-ink-300 text-xs font-semibold text-ink-800 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* User Tag Picker */}
              <UserTagPicker taggedUsers={taggedUsers} onChange={setTaggedUsers} />

              <div>
                <label className="block text-[13px] font-medium text-ink-500 mb-2">Tags (comma separated)</label>
                <input 
                  type="text" 
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="e.g., family, summer, ireland, reflection"
                  className="w-full border border-ink-200 rounded-2xl px-4 py-3.5 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all font-medium text-ink-700 shadow-sm placeholder:font-normal text-sm"
                />
              </div>

            </div>
          )}

          {/* STEP 4: REVIEW & PUBLISH */}
          {step === 4 && (
            <div className="animate-fade-in flex flex-col h-full">
              
              {/* Preview Card */}
              <div className="border border-ink-200 rounded-[24px] p-6 mb-8 bg-white shadow-[0_4px_20px_-4px_rgba(74,58,255,0.08)] relative overflow-hidden flex-1">
                <div className="flex items-center gap-2 mb-4 text-brand-500">
                  {memoryType === "written" ? <PenTool size={18} strokeWidth={2.5}/> : 
                   memoryType === "voice" ? <Mic size={18} strokeWidth={2.5} /> :
                   memoryType === "visual" ? <ImageIcon size={18} strokeWidth={2.5} /> :
                   <Award size={18} strokeWidth={2.5} />}
                  <span className="text-[11px] font-semibold tracking-widest uppercase">{memoryType || "VOICE"} MEMORY</span>
                </div>
                
                <h3 className="text-2xl font-semibold text-ink-900 mb-3">
                  {title || "Untitled Memory"}
                </h3>

                {writtenContent?.trim() && (
                  <p className="text-ink-600 text-sm font-medium line-clamp-3 mb-4 leading-relaxed bg-ink-50 p-3 rounded-xl border border-ink-100 italic">
                    &quot;{writtenContent.trim()}&quot;
                  </p>
                )}

                {memoryType === "visual" && visualFiles.length > 0 && (
                  <div className="mb-4 text-xs font-semibold text-brand-500">
                    📁 {visualFiles.length} photo/video file(s) attached
                  </div>
                )}
                
                <div className="flex flex-wrap items-center gap-3">
                  {mood && (
                    <span className="px-4 py-2 rounded-full border border-brand-500/30 bg-white text-brand-500 text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                      <Smile size={14} strokeWidth={2.5} /> {mood}
                    </span>
                  )}
                  <span className="px-4 py-2 rounded-full border border-ink-200 bg-white text-ink-600 text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                    {visibility === "Private" ? <Lock size={14} /> : visibility === "Family" ? <Users size={14} /> : <Globe size={14} />} 
                    {visibility}
                  </span>
                  {tags && tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
                    <span key={tag} className="text-brand-500 text-[13px] font-semibold">#{tag.replace('#', '')}</span>
                  ))}
                </div>
              </div>

              {/* Share Options */}
              <div className="bg-ink-50 border-t border-b sm:border border-[#E5E9FF] sm:rounded-2xl p-6 -mx-8 sm:mx-0">
                <p className="font-semibold text-ink-900 mb-4 text-[15px]">After publishing, share with:</p>
                <div className="flex flex-wrap items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div className="relative flex items-center">
                      <input type="checkbox" checked={shares.family} onChange={(e) => setShares({...shares, family: e.target.checked})} className="peer w-5 h-5 appearance-none rounded-[6px] border-2 border-brand-500 bg-brand-500 checked:bg-brand-500 transition-all" />
                      <Check size={14} strokeWidth={3.5} className="absolute text-white left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-0 peer-checked:opacity-100" />
                    </div>
                    <span className="text-ink-700 font-semibold text-sm">Family Circle</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div className="relative flex items-center">
                      <input type="checkbox" checked={shares.friends} onChange={(e) => setShares({...shares, friends: e.target.checked})} className="peer w-5 h-5 appearance-none rounded-[6px] border-2 border-brand-500 bg-brand-500 checked:bg-brand-500 transition-all" />
                      <Check size={14} strokeWidth={3.5} className="absolute text-white left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-0 peer-checked:opacity-100" />
                    </div>
                    <span className="text-ink-700 font-semibold text-sm">Close Friends</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div className="relative flex items-center">
                      <input type="checkbox" checked={shares.self} onChange={(e) => setShares({...shares, self: e.target.checked})} className="peer w-5 h-5 appearance-none rounded-[6px] border-2 border-brand-500 bg-brand-500 checked:bg-brand-500 transition-all" />
                      <Check size={14} strokeWidth={3.5} className="absolute text-white left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-0 peer-checked:opacity-100" />
                    </div>
                    <span className="text-ink-700 font-semibold text-sm">Keep to myself</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: SUCCESS */}
          {step === 5 && (
            <div className="animate-scale-up flex flex-col items-center justify-center h-full py-12 text-center">
              
              {/* Green Checkmark Graphic */}
              <div className="relative mb-6">
                <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/40 animate-pulse-slow">
                  <Check size={48} strokeWidth={3.5} className="text-white" />
                </div>
                {/* Floating elements */}
                <div className="absolute -top-2 right-0 text-pink-400 animate-float"><Heart size={20} fill="currentColor" /></div>
                <div className="absolute top-6 -left-3 text-amber-400 animate-float" style={{ animationDelay: '0.5s' }}><Star size={20} fill="currentColor" /></div>
              </div>

              {/* Status Header */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-600 font-semibold text-xs mb-3 border border-emerald-200 shadow-xs">
                <Check size={14} strokeWidth={3} />
                <span>New memory successfully created!</span>
              </div>
              <h3 className="mb-2 text-[24px] font-semibold tracking-[-0.025em] text-ink-900">Memory published</h3>
              <p className="text-ink-500 text-sm font-medium max-w-md mb-8">
                Your memory has been added to your album, archive, and family timeline.
              </p>

              {/* Action Buttons */}
              <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row">
                <button 
                  type="button"
                  onClick={handleClose}
                  className="flex h-11 items-center justify-center rounded-full bg-brand-500 px-6 text-[14px] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(74,58,255,0.6)] transition-all hover:bg-brand-600 active:scale-95"
                >
                  Done
                </button>
                <button 
                  onClick={() => {
                    setStep(1);
                    setMemoryType("");
                    setTitle("");
                    setWrittenContent("");
                    setMood("Reflective");
                    setVisualFiles([]);
                    resetRecording();
                  }}
                  className="flex h-11 items-center justify-center rounded-full border border-ink-900/[0.12] bg-white px-6 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-xs)] transition-all hover:bg-ink-50 active:scale-95"
                >
                  Publish another
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer (Not shown on Step 5) */}
        {step !== 5 && (
          <div className="flex items-center justify-between gap-3 border-t border-ink-900/[0.06] bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
            {step === 1 ? (
              <button 
                onClick={handleClose}
                className="flex h-11 items-center rounded-full border border-ink-900/[0.12] bg-white px-5 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-xs)] transition-all hover:bg-ink-50 active:scale-95"
              >
                Cancel
              </button>
            ) : (
              <button 
                onClick={handleBack}
                className="flex h-11 items-center gap-1.5 rounded-full border border-ink-900/[0.12] bg-white px-5 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-xs)] transition-all hover:bg-ink-50 active:scale-95"
              >
                <ArrowLeft size={16} /> Back
              </button>
            )}

            <div className="flex items-center gap-3">
              
              {step === 4 ? (
                <button 
                  onClick={async () => {
                    setIsPublishing(true);
                    setValidationError("");
                    let publishedMem = null;
                    // Only show the success screen once the server confirms the memory was saved.
                    let savedToBackend = false;
                    try {
                      const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
                      let pathAlbumId = "";
                      if (currentPath.includes("/albums/")) {
                        pathAlbumId = currentPath.split("/albums/")[1]?.split("/")[0] || "";
                      }
                      const targetAlbum = preselectedAlbumId || pathAlbumId || "";
                      const formattedDuration = recordingTime > 0 
                        ? `${Math.floor(recordingTime / 60)}:${(recordingTime % 60).toString().padStart(2, '0')}` 
                        : "01:30";

                      const fileToDataUrl = (file) =>
                        new Promise((resolve) => {
                          if (!file) return resolve(null);
                          if (typeof file === "string") return resolve(file);
                          const reader = new FileReader();
                          reader.onload = () => resolve(reader.result);
                          reader.onerror = () => resolve(undefined);
                          reader.readAsDataURL(file);
                        });

                      const mediaDataUrls = await Promise.all(visualFiles.map(fileToDataUrl));
                      const persistentAudioUrl = audioBlob ? await fileToDataUrl(audioBlob) : (audioUrl || undefined);

                      const mediaItems = mediaDataUrls.map((dataUrl, idx) => {
                        const file = visualFiles[idx];
                        const isVid = file?.type?.startsWith("video/") || (typeof dataUrl === "string" && dataUrl.startsWith("data:video/"));
                        return {
                          url: dataUrl,
                          type: isVid ? "video" : "image",
                          name: file?.name || `media-${idx}`,
                        };
                      });

                      const firstImage = mediaItems.find(m => m.type === "image")?.url || mediaItems[0]?.url;
                      const firstVideo = mediaItems.find(m => m.type === "video")?.url;

                      const memType = memoryType === "visual" ? "Photo" : memoryType === "written" ? "Written" : memoryType === "milestone" ? "Milestone" : "Voice";
                      const chosenVisibility = visibility || "Private";

                      const milestoneDesc = lifeChapter 
                        ? `Life milestone (${lifeChapter}) scored ${significance}/5 in significance.` 
                        : "Life milestone memory captured on Spoken Odyssey.";

                      const newMem = {
                        id: `mem-${Date.now()}`,
                        title: title.trim() || (memoryType === "voice" ? "Voice Recording" : memoryType === "visual" ? "Visual Memory" : memoryType === "milestone" ? "Life Milestone" : "Memory"),
                        description: writtenContent?.trim() || (
                          memoryType === "written" ? "Written memory reflection" : 
                          memoryType === "visual" ? "Visual memory album" : 
                          memoryType === "milestone" ? milestoneDesc : 
                          "Voice recording memory"
                        ),
                        type: memType,
                        date: new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
                        albumId: targetAlbum,
                        albums: [targetAlbum],
                        privacy: chosenVisibility,
                        visibility: chosenVisibility,
                        tags: tags ? tags.split(",").map(t => t.trim()).filter(Boolean) : ["memory"],
                        taggedUserIds: taggedUsers.map(u => u.id),
                        taggedUsers: taggedUsers,
                        duration: formattedDuration,
                        audioUrl: persistentAudioUrl,
                        audio: persistentAudioUrl,
                        image: firstImage || undefined,
                        cover: firstImage || undefined,
                        videoUrl: firstVideo || undefined,
                        media: mediaItems.length > 0 ? mediaItems : undefined,
                        images: mediaItems.filter(m => m.type === "image").map(m => m.url),
                        videos: mediaItems.filter(m => m.type === "video").map(m => m.url),
                        mood: mood || "Reflective",
                        createdAt: new Date().toISOString(),
                      };
                      publishedMem = newMem;

                      // Local memory reference initialized; authoritative database save happens below

                      const token = (await getToken()) || (typeof window !== "undefined" ? localStorage.getItem("spokenOdysseyToken") : null);
                      console.log("[PUBLISH DEBUG] Step 1 - Token obtained:", token ? `${token.substring(0, 30)}...` : "NULL/EMPTY");
                      console.log("[PUBLISH DEBUG] Step 1 - firebaseUser:", firebaseUser ? { uid: firebaseUser.uid, email: firebaseUser.email } : "NULL");
                      console.log("[PUBLISH DEBUG] Step 1 - memoryType:", memoryType);
                      console.log("[PUBLISH DEBUG] Step 1 - title:", title);
                      console.log("[PUBLISH DEBUG] Step 1 - taggedUsers:", taggedUsers);
                      console.log("[PUBLISH DEBUG] Step 1 - visualFiles count:", visualFiles.length);
                      console.log("[PUBLISH DEBUG] Step 1 - chosenVisibility:", chosenVisibility);
                      
                      if (!token) {
                        console.error("[PUBLISH DEBUG] ❌ NO TOKEN! Memory will NOT be saved to backend.");
                        setValidationError("Authentication error: No token available. Please log in again.");
                      }
                      
                      if (token) {
                        const formData = new FormData();
                        const backendType = memoryType === "visual" ? "Photo" : memoryType === "written" ? "Written" : memoryType === "milestone" ? "Milestone" : "Voice";
                        const cleanTitle = title.trim() || (memoryType === "voice" ? "Voice Recording" : memoryType === "visual" ? "Visual Memory" : memoryType === "milestone" ? "Life Milestone" : "Memory");
                        
                        formData.append("type", backendType);
                        formData.append("title", cleanTitle);
                        if (writtenContent) formData.append("description", writtenContent);
                        if (mood) formData.append("mood", mood);
                        formData.append("visibility", chosenVisibility);
                        formData.append("privacy", chosenVisibility);
                        formData.append("status", "published");
                        if (tags) formData.append("tags", tags);
                        if (taggedUsers.length > 0) {
                          formData.append("taggedUserIds", JSON.stringify(taggedUsers.map(u => u.id)));
                        }
                        if (isTimeCapsule) {
                          formData.append("isVaultLocked", "true");
                          if (capsuleUnlockAt) {
                            formData.append("unlockAt", new Date(capsuleUnlockAt).toISOString());
                          }
                        }
                        
                        if (memoryType === "voice" && audioBlob) {
                          formData.append("media", audioBlob, `voice_recording_${Date.now()}.webm`);
                        }
                        if (memoryType === "visual" && visualFiles.length > 0) {
                          visualFiles.forEach((file, idx) => {
                            console.log(`[PUBLISH DEBUG] Step 2 - Appending visual file ${idx}:`, file?.name, file?.type, file?.size, "isFile:", file instanceof File);
                            formData.append("media", file);
                          });
                        }
                        
                        console.log("[PUBLISH DEBUG] Step 3 - FormData built. Fields:");
                        for (const [key, value] of formData.entries()) {
                          if (value instanceof File || value instanceof Blob) {
                            console.log(`  ${key}: [File] name=${value.name}, type=${value.type}, size=${value.size}`);
                          } else {
                            console.log(`  ${key}: ${value}`);
                          }
                        }

                        let rawRes = null;
                        try {
                          console.log("[PUBLISH DEBUG] Step 4 - Calling createMemoryOnBackend...");
                          rawRes = await createMemoryOnBackend(token, formData);
                          console.log("[PUBLISH DEBUG] Step 5 - Backend response:", JSON.stringify(rawRes).substring(0, 500));
                        } catch (backendErr) {
                          console.error("[PUBLISH DEBUG] ❌ Step 5 - Backend creation FAILED:", backendErr);
                          console.error("[PUBLISH DEBUG] ❌ Error details:", backendErr.message, backendErr.status, backendErr.data);
                          setValidationError(`Cloud save error: ${backendErr.message || "Failed to save memory to backend"}`);
                        }

                        const createdBackendMem = rawRes?.data || rawRes;
                        const realDbId = createdBackendMem?.id || createdBackendMem?._id;
                        console.log("[PUBLISH DEBUG] Step 6 - realDbId:", realDbId);
                        console.log("[PUBLISH DEBUG] Step 6 - createdBackendMem:", createdBackendMem ? JSON.stringify(createdBackendMem).substring(0, 300) : "NULL");

                        if (realDbId) {
                          savedToBackend = true;
                          const backendMediaList = Array.isArray(createdBackendMem.mediaList) ? createdBackendMem.mediaList : [];
                          const backendVideo = backendMediaList.find((item) => item?.mediaMimeType?.startsWith("video/"));
                          const backendImage = backendMediaList.find((item) => item?.mediaMimeType?.startsWith("image/"));

                          publishedMem = {
                            ...newMem,
                            ...createdBackendMem,
                            _id: realDbId,
                            id: realDbId,
                            mediaList: backendMediaList.length > 0 ? backendMediaList : newMem.mediaList,
                            taggedUsers: (Array.isArray(createdBackendMem.taggedUsers) && createdBackendMem.taggedUsers.length > 0) 
                              ? createdBackendMem.taggedUsers 
                              : newMem.taggedUsers,
                            taggedUserIds: (Array.isArray(createdBackendMem.taggedUserIds) && createdBackendMem.taggedUserIds.length > 0) 
                              ? createdBackendMem.taggedUserIds 
                              : newMem.taggedUserIds,
                          };

                          if (memoryType === "voice" && createdBackendMem.mediaUrl) {
                            publishedMem.audioUrl = createdBackendMem.mediaUrl;
                            publishedMem.audio = createdBackendMem.mediaUrl;
                            publishedMem.mediaUrl = createdBackendMem.mediaUrl;
                          } else if (memoryType === "visual") {
                            publishedMem.audioUrl = undefined;
                            publishedMem.audio = undefined;
                            publishedMem.mediaUrl = backendVideo?.mediaUrl || createdBackendMem.mediaUrl || publishedMem.mediaUrl;
                            publishedMem.videoUrl = backendVideo?.mediaUrl || publishedMem.videoUrl;
                            publishedMem.image = backendImage?.mediaUrl || backendVideo?.thumbnailUrl || createdBackendMem.thumbnailUrl || publishedMem.image;
                            publishedMem.cover = publishedMem.image;
                          }
                          
                          console.log("[PUBLISH DEBUG] ✅ Step 7 - Memory saved to DB with ID:", realDbId);
                          
                          // Overwrite local duplicate with authoritative backend copy and real database ID
                          try {
                            const userKey = firebaseUser?.uid ? `spokenOdysseyLocalMemories_${firebaseUser.uid}` : "spokenOdysseyLocalMemories";
                            const saved = localStorage.getItem(userKey) || localStorage.getItem("spokenOdysseyLocalMemories");
                            if (saved) {
                              const existing = JSON.parse(saved);
                              const filtered = existing.filter(m => m.id !== newMem.id && m.id !== realDbId);
                              localStorage.setItem(userKey, JSON.stringify([publishedMem, ...filtered].slice(0, 30)));
                            }
                          } catch (e) { console.error("Error updating local store:", e); }

                          try {
                            const { invalidateCachePattern } = await import("@/lib/cache");
                            invalidateCachePattern("dashboard_home_|memories_|family_shared_|album_|user_albums_|discovery_|profile_");
                          } catch (_) {}
                        } else {
                          console.error("[PUBLISH DEBUG] ❌ Step 7 - NO realDbId! Memory was NOT saved to database.");
                          console.error("[PUBLISH DEBUG] rawRes was:", rawRes);
                          setValidationError((current) => current || "We couldn't save your memory. Please check your connection and try again.");
                        }
                      }
                    } catch (err) {
                      console.error("[PUBLISH DEBUG] ❌ OUTER CATCH - Failed to publish memory:", err);
                      console.error("[PUBLISH DEBUG] Stack:", err.stack);
                      setValidationError("Something went wrong while publishing. Please try again.");
                    } finally {
                      setIsPublishing(false);
                      publishingRef.current = false;
                      if (savedToBackend) {
                        window.dispatchEvent(new CustomEvent("memoryPublished", { detail: { memory: publishedMem } }));
                        setStep(5);
                      } else {
                        toast.error("Your memory wasn't published. Nothing was lost — review the message and try again.");
                      }
                    }
                  }}
                  disabled={isPublishing}
                  className="btn-gradient h-11 px-6 text-[14px] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isPublishing ? <><Loader2 size={16} className="animate-spin" /> Publishing…</> : "Publish memory"}
                </button>
              ) : (
                <button 
                  onClick={handleNext}
                  disabled={step === 1 && !memoryType}
                  className={clsx(
                    "flex h-11 items-center gap-1.5 rounded-full px-6 text-[14px] font-semibold text-white transition-all active:scale-95",
                    (step === 1 && !memoryType) ? "cursor-not-allowed bg-ink-200" : "bg-brand-500 shadow-[0_8px_20px_-10px_rgba(74,58,255,0.6)] hover:bg-brand-600"
                  )}
                >
                  Continue <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
