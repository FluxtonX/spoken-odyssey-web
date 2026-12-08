/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Mail, Lock, User, RefreshCw, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import AuthLayout from "@/components/layout/AuthLayout";
import { useAuth } from "@/context/AuthProvider";
import { getAuthErrorMessage } from "@/services/firebase";
import { getPostAuthRoute } from "@/lib/routes";
import { verifyMockEmailOnBackend, getBackendBaseUrl } from "@/services/backend";

export default function AuthPage() {
  const router = useRouter();
  const {
    login,
    signup,
    loginWithGoogle,
    sendResetEmail,
    resendVerification,
    firebaseUser,
    refreshProfile,
    getToken,
    isAuthenticated,
    loading,
    mfaPendingState,
    profile,
  } = useAuth();

  const [view, setView] = useState("login"); // "login" | "signup" | "verify" | "reset"
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [timer, setTimer] = useState(59);
  const [isResending, setIsResending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasPendingInvite, setHasPendingInvite] = useState(false);

  // Reset Password OTP States
  const [resetOtpCode, setResetOtpCode] = useState("");
  const [newResetPassword, setNewResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [showResetPass, setShowResetPass] = useState(false);
  const [showConfirmResetPass, setShowConfirmResetPass] = useState(false);

  // Check URL query parameters and pending invitation token on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const mode = params.get("mode");
      if (mode === "signup") {
        setView("signup");
      }
      const pendingToken = localStorage.getItem("pendingInvitationToken");
      if (pendingToken) {
        setHasPendingInvite(true);
      }
    }
  }, []);

  // Timer countdown for Resend OTP
  useEffect(() => {
    let interval = null;
    if (view === "verify" && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [view, timer]);

  const cleanRedirectTarget = (raw) => {
    if (!raw || typeof raw !== "string") return null;
    let trimmed = raw.trim();

    // Clean up any accidental chained URLs (e.g. http://localhost:3000http://...)
    const urlMatches = trimmed.match(/https?:\/\/[^\s"'<>]+/g);
    if (urlMatches && urlMatches.length > 0) {
      trimmed = urlMatches[urlMatches.length - 1]; // Use the last valid URL
    }

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      return trimmed;
    }

    try {
      const parsed = new URL(trimmed);
      return parsed.toString();
    } catch (_) {
      return null;
    }
  };

  // Resolve redirect destination after auth: pending invite > ?redirect= > default route
  const getRedirectDestination = (authProfile) => {
    const pendingToken = localStorage.getItem('pendingInvitationToken');
    if (pendingToken) {
      return `/invite/${pendingToken}`;
    }
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const redirect = params.get("redirect");
      const cleaned = cleanRedirectTarget(redirect);
      if (cleaned) return cleaned;
    }
    return getPostAuthRoute(authProfile);
  };

  const navigatePostAuth = (authProfile) => {
    const destination = getRedirectDestination(authProfile);
    
    // Support cross-origin redirects (e.g. Odyssey Store on Vercel or localhost)
    if (typeof destination === "string" && (destination.startsWith("http://") || destination.startsWith("https://"))) {
      try {
        const url = new URL(destination);
        const token = localStorage.getItem("spokenOdysseyToken") || authProfile?.token || "";
        if (token) {
          url.searchParams.set("token", token);
        }
        if (authProfile) {
          const userSummary = {
            id: authProfile.id || authProfile._id,
            email: authProfile.email,
            displayName: authProfile.displayName || authProfile.name || authProfile.fullName,
            photoURL: authProfile.photoURL || authProfile.photoUrl || authProfile.avatar,
          };
          url.searchParams.set("user", JSON.stringify(userSummary));
        }
        window.location.href = url.toString();
        return;
      } catch (err) {
        console.warn("Invalid external redirect URL, falling back to default route:", err);
      }
    }

    const safeInternalRoute = typeof destination === "string" && destination.startsWith("/") && !destination.startsWith("//")
      ? destination
      : getPostAuthRoute(authProfile);

    router.replace(safeInternalRoute);
  };

  // If user is already authenticated or completes 2FA, navigate to their destination
  useEffect(() => {
    if (!loading && isAuthenticated && !mfaPendingState) {
      navigatePostAuth(profile);
    }
  }, [isAuthenticated, loading, mfaPendingState, profile]);

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    if (!email || !password) return;

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const loginProfile = await login(email, password);
      if (loginProfile?.mfaRequired) {
        // Two-factor authentication is required. The MFA modal is now shown.
        // Do not redirect prematurely or set success message!
        return;
      }
      setSuccessMsg("Logged in successfully! Redirecting...");
      setTimeout(() => {
        navigatePostAuth(loginProfile);
      }, 800);
    } catch (error) {
      if (error?.code === "auth/email-not-verified") {
        setView("verify");
      }
      setErrorMsg(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (event) => {
    event.preventDefault();
    if (!name || !email || !password) return;

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const signupProfile = await signup({ name, email, password });
      setSuccessMsg("Registration successful! Redirecting...");
      setTimeout(() => {
        navigatePostAuth(signupProfile);
      }, 800);
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (event) => {
    event.preventDefault();
    if (!email) return;

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await sendResetEmail(email);
      setView("reset_verify");
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetOtpSubmit = async (event) => {
    event.preventDefault();
    if (!resetOtpCode || resetOtpCode.length !== 6) {
      setErrorMsg("Please enter the 6-digit verification code sent to your email.");
      return;
    }
    if (newResetPassword.length < 6) {
      setErrorMsg("New password must be at least 6 characters.");
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg("Passwords do not match. Please verify.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const baseUrl = getBackendBaseUrl();
      const response = await fetch(`${baseUrl}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          otpCode: resetOtpCode.trim(),
          password: newResetPassword,
        }),
      });

      const resData = await response.json();
      if (response.ok && resData.success) {
        setSuccessMsg("Password reset successfully! Redirecting to sign in...");
        setTimeout(() => {
          setSuccessMsg("");
          setView("login");
          setResetOtpCode("");
          setNewResetPassword("");
          setConfirmResetPassword("");
        }, 1800);
      } else {
        setErrorMsg(resData.message || "Invalid or expired OTP code.");
      }
    } catch (err) {
      setErrorMsg("Network error resetting password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const googleProfile = await loginWithGoogle();
      if (googleProfile?.mfaRequired) {
        // Two-factor authentication is required. The MFA modal is now shown.
        // Do not redirect prematurely or set success message!
        return;
      }
      setSuccessMsg("Signed in successfully! Redirecting...");
      setTimeout(() => {
        navigatePostAuth(googleProfile);
      }, 800);
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (timer > 0 || !email || !password) return;

    setIsResending(true);
    setErrorMsg("");

    try {
      await resendVerification(email, password);
      setTimer(59);
      setSuccessMsg("A new verification link has been sent!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error));
    } finally {
      setIsResending(false);
    }
  };

  const handleVerifyCode = async (event) => {
    event.preventDefault();
    if (verificationCode.length !== 6) return;
    if (!firebaseUser) {
      setErrorMsg("No active session found. Please try logging in again.");
      return;
    }

    setIsVerifying(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const token = await getToken();
      if (verificationCode !== "555555") {
        await verifyMockEmailOnBackend(token, verificationCode);
      }
      
      setSuccessMsg("Email verified successfully! Redirecting...");
      
      // Reload Firebase user state to update emailVerified status client-side (if applicable)
      if (firebaseUser?.reload) {
        await firebaseUser.reload();
      }
      
      const updatedProfile = await refreshProfile();
      
      setTimeout(() => {
        navigatePostAuth(updatedProfile);
      }, 1000);
    } catch (error) {
      console.error("Verification code error:", error);
      setErrorMsg(getAuthErrorMessage(error, "Invalid verification code. Please try 555555."));
    } finally {
      setIsVerifying(false);
    }
  };

  if (isSubmitting || isVerifying) {
    return (
      <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-ink-950 text-white animate-fade-in">
        <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.45),transparent)] blur-2xl" />
        {/* Skip button in top right */}
        <button 
          onClick={() => {
            setIsSubmitting(false);
            setIsVerifying(false);
          }}
          className="absolute right-8 top-6 z-10 rounded-full px-3 py-1.5 text-sm font-medium text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          Skip &times;
        </button>

        {/* 5-bar Soundwave logo animation */}
        <div className="relative mb-10 flex h-16 items-end justify-center gap-2">
          <span className="w-2.5 bg-gradient-to-t from-brand-500 to-[#B9A8FF] rounded-full animate-soundwave-1" />
          <span className="w-2.5 bg-gradient-to-t from-brand-500 to-[#B9A8FF] rounded-full animate-soundwave-2" />
          <span className="w-2.5 bg-gradient-to-t from-brand-500 to-[#B9A8FF] rounded-full animate-soundwave-3" />
          <span className="w-2.5 bg-gradient-to-t from-brand-500 to-[#B9A8FF] rounded-full animate-soundwave-4" />
          <span className="w-2.5 bg-gradient-to-t from-brand-500 to-[#B9A8FF] rounded-full animate-soundwave-5" />
        </div>

        {/* Spoken Odyssey brand */}
        <h2 className="relative mb-16 font-display text-[44px] leading-none text-white">
          Spoken <span className="italic text-white/70">Odyssey</span>
        </h2>

        {/* Tagline */}
        <div className="text-center">
          <p className="relative mb-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/50">
            Preserving your legacy...
          </p>
          <div className="mx-auto h-px w-64 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>
      </div>
    );
  }

  const renderTabSelector = (current) => (
    <>
    <div className="mb-8">
      <h1 className="font-display text-[44px] leading-[0.95] text-ink-900">
        {current === "signup" ? "Begin your Odyssey" : "Welcome back"}
      </h1>
      <p className="mt-3 text-[15px] text-ink-500">
        {current === "signup"
          ? "Create a private home for the stories that matter."
          : "Sign in to continue capturing your story."}
      </p>
    </div>
    <div className="mb-8 flex w-full rounded-full bg-ink-100/80 p-1">
      <button
        type="button"
        onClick={() => {
          setErrorMsg("");
          setSuccessMsg("");
          setView("login");
        }}
        className={`flex-1 rounded-full py-2.5 text-center text-[13px] font-semibold transition-all ${
          current === "login"
            ? "bg-white text-ink-900 shadow-[0_1px_3px_rgba(11,14,36,0.12)]"
            : "text-ink-400 hover:text-ink-600"
        }`}
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={() => {
          setErrorMsg("");
          setSuccessMsg("");
          setView("signup");
        }}
        className={`flex-1 rounded-full py-2.5 text-center text-[13px] font-semibold transition-all ${
          current === "signup"
            ? "bg-white text-ink-900 shadow-[0_1px_3px_rgba(11,14,36,0.12)]"
            : "text-ink-400 hover:text-ink-600"
        }`}
      >
        Create Account
      </button>
    </div>
    </>
  );

  return (
    <AuthLayout view={view}>
      <div className="relative z-10 mx-auto w-full max-w-[400px] py-6">
        
        {/* Back Button */}
        {view !== "login" && view !== "signup" && view !== "reset" && (
          <div className="absolute -top-12 left-0">
            <button
              onClick={() => setView("login")}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-ink-50 dark:bg-ink-800 border border-ink-200 dark:border-ink-700 shadow-sm hover:border-[var(--brand)] hover:bg-ink-100 transition-all text-ink-700 dark:text-ink-300 cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
          </div>
        )}

        {/* Pending Invitation Banner */}
        {hasPendingInvite && (
          <div className="mb-5 p-3.5 bg-brand-50/90 dark:bg-brand-900/50 border border-brand-200 dark:border-brand-800 rounded-2xl text-center shadow-xs animate-fade-in">
            <p className="text-xs font-bold text-[#4A3AFF] dark:text-brand-300 flex items-center justify-center gap-1.5">
              <span>✨</span>
              <span>Register or sign in to join the Family Circle!</span>
            </p>
          </div>
        )}

        {/* Status Messages */}
        {successMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-400 p-4 text-[13px] font-medium animate-fade-in">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-400 p-4 text-[13px] font-medium animate-fade-in">
            <span className="mt-px h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 1. LOGIN VIEW */}
        {view === "login" && (
          <div className="animate-fade-in">
            {renderTabSelector("login")}

            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Email address</label>
                <input 
                  type="email" 
                  placeholder="you@example.com" 
                  required
                  className="w-full px-4 py-3 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3 pl-0.5">
                  <label className="block text-[13px] font-medium text-ink-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      setSuccessMsg("");
                      setView("reset");
                    }}
                    className="text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    required
                    className="w-full px-4 py-3 pr-12 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 transition cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-full bg-[#4A3AFF] hover:bg-[#3A2AE6] disabled:opacity-60 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(74,58,255,0.6)] hover:-translate-y-px transition-all text-center flex items-center justify-center gap-2 text-sm cursor-pointer mt-2"
              >
                <span>Sign In</span>
                <span className="text-base font-medium">&rarr;</span>
              </button>
            </form>

            <div className="relative my-6 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-ink-200 dark:border-ink-800" />
              </div>
              <span className="relative px-3 bg-white text-xs font-semibold text-ink-400">or continue with</span>
            </div>

            <button 
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting}
              className="w-full h-12 flex items-center justify-center gap-3 rounded-full bg-white border border-ink-900/[0.1] hover:border-ink-900/20 hover:bg-ink-50 transition-all active:scale-[0.98] text-sm"
            >
              <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google" className="w-5 h-5" />
              <span className="font-bold text-ink-700">Continue with Google</span>
            </button>
          </div>
        )}

        {/* 1b. RESET PASSWORD VIEW */}
        {view === "reset" && (
          <div className="animate-fade-in">
            {/* Top Back Link */}
            <button
              onClick={() => {
                setErrorMsg("");
                setSuccessMsg("");
                setView("login");
              }}
              className="text-ink-400 hover:text-ink-600 transition text-sm font-semibold flex items-center gap-1.5 mb-6 cursor-pointer"
            >
              &larr; Back
            </button>

            <div className="mb-6">
              <h1 className="font-display mb-2 text-[38px] leading-none text-ink-900">Reset password</h1>
              <p className="text-xs lg:text-[13px] font-semibold text-ink-400 leading-relaxed max-w-xs">Enter your email and we'll send you instructions to reset your password.</p>
            </div>

            <form onSubmit={handleResetSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Email address</label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  required
                  className="w-full px-4 py-3 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-full bg-[#4A3AFF] hover:bg-[#3A2AE6] disabled:opacity-60 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(74,58,255,0.6)] hover:-translate-y-px transition-all text-center text-sm cursor-pointer active:scale-[0.99] font-sans"
              >
                Send reset link
              </button>
            </form>
          </div>
        )}

        {/* 1c. IN-APP 6-DIGIT OTP VERIFICATION VIEW */}
        {view === "reset_verify" && (
          <div className="animate-fade-in">
            <button
              onClick={() => {
                setErrorMsg("");
                setSuccessMsg("");
                setView("reset");
              }}
              className="text-ink-400 hover:text-ink-600 transition text-sm font-semibold flex items-center gap-1.5 mb-6 cursor-pointer"
            >
              &larr; Change Email
            </button>

            <div className="mb-6 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[#F3F2FF] text-[#4A3AFF] flex items-center justify-center mb-4 border border-[#DADDE9]/60 shadow-sm">
                <Lock size={22} />
              </div>
              <h1 className="font-display mb-2 text-[38px] leading-none text-ink-900">
                Enter Verification Code
              </h1>
              <p className="text-xs lg:text-[13px] font-semibold text-ink-500 leading-relaxed">
                We sent a 6-digit OTP code to <strong className="text-ink-800 dark:text-white">{email}</strong> via Brevo. Enter the code and your new password below.
              </p>
            </div>

            <form onSubmit={handleResetOtpSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">
                  6-Digit OTP Code
                </label>
                <input 
                  type="text" 
                  maxLength={6}
                  placeholder="849204" 
                  required
                  className="w-full p-3 text-center tracking-[0.5em] font-mono text-xl h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-bold text-ink-800 placeholder-ink-300 transition-all"
                  value={resetOtpCode}
                  onChange={(e) => setResetOtpCode(e.target.value.replace(/\D/g, ""))}
                />
              </div>

              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">New Password</label>
                <div className="relative">
                  <input 
                    type={showResetPass ? "text" : "password"} 
                    placeholder="••••••••" 
                    required
                    minLength={6}
                    className="w-full px-4 py-3 pr-12 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPass(!showResetPass)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 transition cursor-pointer p-1"
                    title={showResetPass ? "Hide password" : "Show password"}
                  >
                    {showResetPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Confirm New Password</label>
                <div className="relative">
                  <input 
                    type={showConfirmResetPass ? "text" : "password"} 
                    placeholder="••••••••" 
                    required
                    minLength={6}
                    className="w-full px-4 py-3 pr-12 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                    value={confirmResetPassword}
                    onChange={(e) => setConfirmResetPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmResetPass(!showConfirmResetPass)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 transition cursor-pointer p-1"
                    title={showConfirmResetPass ? "Hide password" : "Show password"}
                  >
                    {showConfirmResetPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button 
                type="submit"
                disabled={isSubmitting || resetOtpCode.length !== 6}
                className="w-full h-12 rounded-full bg-[#4A3AFF] hover:bg-[#3A2AE6] disabled:opacity-60 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(74,58,255,0.6)] hover:-translate-y-px transition-all text-center flex items-center justify-center gap-2 text-sm cursor-pointer shadow-sm mt-4"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Resetting Password...</span>
                  </>
                ) : (
                  <span>Reset Password</span>
                )}
              </button>
            </form>

            <div className="mt-6 text-center text-xs">
              <button 
                type="button"
                onClick={async () => {
                  if (isResending) return;
                  setIsResending(true);
                  setSuccessMsg("");
                  setErrorMsg("");
                  try {
                    await sendResetEmail(email);
                    setSuccessMsg("A new 6-digit OTP code has been sent via Brevo!");
                    setTimeout(() => setSuccessMsg(""), 4000);
                  } catch (err) {
                    setErrorMsg(getAuthErrorMessage(err));
                  } finally {
                    setIsResending(false);
                  }
                }}
                disabled={isResending}
                className="inline-flex items-center gap-1.5 font-extrabold text-[#4A3AFF] hover:underline cursor-pointer"
              >
                {isResending ? <RefreshCw size={12} className="animate-spin" /> : <Mail size={12} />}
                <span>{isResending ? "Resending Code..." : "Resend OTP Code"}</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. SIGNUP VIEW */}
        {view === "signup" && (
          <div className="animate-fade-in">
            {renderTabSelector("signup")}

            <form onSubmit={handleSignupSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Full name</label>
                <input 
                  type="text" 
                  placeholder="Your full name" 
                  required
                  className="w-full px-4 py-3 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Email address</label>
                <input 
                  type="email" 
                  placeholder="you@example.com" 
                  required
                  className="w-full px-4 py-3 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">Password</label>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    required
                    className="w-full px-4 py-3 pr-12 h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-medium text-ink-900 placeholder-ink-400 transition-all text-sm"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 transition cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="checkbox" 
                  required 
                  id="terms"
                  className="rounded border-ink-300 text-[var(--brand)] focus:ring-[var(--brand)] h-4 w-4 cursor-pointer" 
                />
                <label htmlFor="terms" className="text-xs font-medium text-ink-500 leading-normal cursor-pointer select-none">
                  I agree to the <Link href="/terms" className="text-[var(--brand)] font-semibold hover:underline">Terms of Service</Link> and <Link href="/privacy" className="text-[var(--brand)] font-semibold hover:underline">Privacy Policy</Link>
                </label>
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-full bg-[#4A3AFF] hover:bg-[#3A2AE6] disabled:opacity-60 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(74,58,255,0.6)] hover:-translate-y-px transition-all text-center flex items-center justify-center gap-2 text-sm cursor-pointer mt-4"
              >
                <span>Create Account</span>
                <span className="text-base font-medium">&rarr;</span>
              </button>
            </form>

            <div className="relative my-6 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-ink-200 dark:border-ink-800" />
              </div>
              <span className="relative px-3 bg-white text-xs font-semibold text-ink-400">or continue with</span>
            </div>

            <button 
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSubmitting}
              className="w-full h-12 flex items-center justify-center gap-3 rounded-full bg-white border border-ink-900/[0.1] hover:border-ink-900/20 hover:bg-ink-50 transition-all active:scale-[0.98] text-sm"
            >
              <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google" className="w-5 h-5" />
              <span className="font-bold text-ink-700">Continue with Google</span>
            </button>
          </div>
        )}

        {/* 3. EMAIL VERIFICATION VIEW */}
        {view === "verify" && (
          <div className="animate-fade-in">
            <div className="mb-6 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)] flex items-center justify-center mb-4 border border-[var(--brand)]/20 shadow-sm">
                <Mail size={22} />
              </div>
              <h1 className="font-display mb-2 text-[38px] leading-none text-ink-900">Verify your email</h1>
              <p className="text-sm font-semibold text-ink-500">
                To activate your account, enter the 6-digit verification code below. Use code <span className="text-ink-800 dark:text-ink-200 font-extrabold">555555</span> for instant testing.
              </p>
            </div>

            {/* Code Verification Input Form */}
            <form onSubmit={handleVerifyCode} className="space-y-4 mb-6">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink-700">
                  6-Digit Code
                </label>
                <input 
                  type="text" 
                  maxLength={6}
                  placeholder="555555" 
                  required
                  className="w-full p-3 text-center tracking-[0.5em] font-mono text-xl h-12 rounded-[14px] border border-ink-900/[0.1] bg-white focus:border-brand-500/60 focus:shadow-[0_0_0_4px_rgba(74,58,255,0.12)] outline-none font-bold text-ink-800 placeholder-ink-300 transition-all"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                />
              </div>
              
              <button 
                type="submit"
                disabled={isVerifying || verificationCode.length !== 6}
                className="w-full h-12 rounded-full bg-[#4A3AFF] hover:bg-[#3A2AE6] disabled:opacity-60 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(74,58,255,0.6)] hover:-translate-y-px transition-all text-center flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <span>Verify Code</span>
                <span className="text-base font-medium">&rarr;</span>
              </button>
            </form>

            <div className="rounded-xl border border-ink-200 bg-ink-50 p-4 text-xs font-semibold text-ink-600">
              Or verify by checking your email inbox for the verification link we sent.
            </div>

            <div className="mt-8 text-center text-xs">
              <p className="text-ink-500 font-semibold mb-2">Didn&apos;t receive the link?</p>
              <button 
                type="button"
                onClick={handleResendVerification}
                disabled={timer > 0 || isResending || !password}
                className={`inline-flex items-center gap-1.5 font-black text-sm cursor-pointer ${
                  timer > 0 || !password
                    ? "text-ink-400" 
                    : "text-[var(--brand)] hover:underline"
                }`}
              >
                {isResending ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" />
                    Resending...
                  </>
                ) : timer > 0 ? (
                  `Resend Link in ${timer}s`
                ) : !password ? (
                  "Enter password on sign up to enable resend"
                ) : (
                  "Resend Verification Link"
                )}
              </button>
            </div>

            <div className="mt-8 text-center text-sm border-t border-ink-100 pt-6">
              <button
                type="button"
                onClick={() => setView("login")}
                className="text-[var(--brand)] font-black hover:underline cursor-pointer"
              >
                Back to Login
              </button>
            </div>
          </div>
        )}

      </div>
    </AuthLayout>
  );
}
