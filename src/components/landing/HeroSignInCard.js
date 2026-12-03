"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, ArrowUpRight, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import { getAuthErrorMessage } from "@/services/firebase";

export default function HeroSignInCard() {
  const router = useRouter();
  const { login, loginWithGoogle } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const authProfile = await login(email, password);
      if (authProfile?.mfaRequired) {
        // MFA modal will be automatically triggered by RootLayout MfaVerificationModal
        return;
      }
      router.replace("/home");
    } catch (err) {
      console.error("Sign in error:", err);
      setErrorMsg(getAuthErrorMessage(err) || "Failed to sign in. Please verify your credentials.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleSubmitting(true);
    setErrorMsg("");

    try {
      const authProfile = await loginWithGoogle();
      if (authProfile?.mfaRequired) {
        return;
      }
      router.replace("/home");
    } catch (err) {
      console.error("Google sign in error:", err);
      setErrorMsg(getAuthErrorMessage(err) || "Google sign in failed. Please try again.");
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  const handleAppleSignIn = () => {
    setErrorMsg("Apple sign-in is coming soon to your platform. Please use Google or email.");
  };

  const busy = isSubmitting || isGoogleSubmitting;

  return (
    <div className="relative z-20 w-full max-w-[400px]">
      {/* Soft brand halo behind the card */}
      <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,rgba(74,58,255,0.35),transparent_70%)] blur-2xl" />

      <div className="rounded-[28px] border border-white/70 bg-white/95 p-6 shadow-[0_30px_80px_-24px_rgba(6,8,24,0.55)] backdrop-blur-xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-[30px] leading-none text-ink-900">Welcome back</h2>
            <p className="mt-2 text-[13px] text-ink-500">Sign in to continue your Odyssey.</p>
          </div>
          <img src="/brand/odyssey-mark.png" alt="" aria-hidden="true" className="h-10 w-10 shrink-0 object-contain" />
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200/80 bg-rose-50 p-3 text-[12px] font-medium text-rose-700 animate-fadeIn">
            <AlertCircle size={15} className="mt-px shrink-0 text-rose-600" />
            <span className="flex-1">{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="field flex h-12 items-center gap-3 px-4 focus-within:border-brand-500/60 focus-within:shadow-[0_0_0_4px_rgba(74,58,255,0.12)]">
            <Mail size={16} className="shrink-0 text-ink-400" strokeWidth={2} />
            <span className="sr-only">Email address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="h-full w-full bg-transparent text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none"
            />
          </label>

          <div>
            <label className="field flex h-12 items-center gap-3 px-4 focus-within:border-brand-500/60 focus-within:shadow-[0_0_0_4px_rgba(74,58,255,0.12)]">
              <Lock size={16} className="shrink-0 text-ink-400" strokeWidth={2} />
              <span className="sr-only">Password</span>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="h-full w-full bg-transparent text-[14px] text-ink-900 placeholder:text-ink-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="shrink-0 rounded-full p-1 text-ink-400 transition hover:text-ink-800"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </label>

            <div className="mt-2 text-right">
              <Link href="/auth?mode=reset" className="text-[12px] font-medium text-brand-500 transition hover:text-brand-700">
                Forgot password?
              </Link>
            </div>
          </div>

          <button type="submit" disabled={busy} className="btn-gradient h-12 w-full text-[14px] disabled:opacity-60">
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Signing in…</span>
              </>
            ) : (
              <>
                <span>Sign in</span>
                <ArrowUpRight size={16} strokeWidth={2.2} />
              </>
            )}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-ink-900/[0.08]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-400">or</span>
          <div className="h-px flex-1 bg-ink-900/[0.08]" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="btn-ghost h-11 rounded-2xl text-[13px] disabled:opacity-60"
          >
            {isGoogleSubmitting ? (
              <Loader2 size={15} className="animate-spin text-ink-500" />
            ) : (
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3h3.88c2.27-2.09 3.66-5.17 3.66-9.09z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.27v3.09C3.25 21.35 7.34 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.32c-.25-.72-.38-1.49-.38-2.32s.13-1.6.38-2.32V6.59H1.27C.46 8.21 0 10.05 0 12s.46 3.79 1.27 5.41l4.01-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.65 1.27 6.59l4.01 3.09c.95-2.83 3.6-4.93 6.72-4.93z" />
              </svg>
            )}
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={handleAppleSignIn}
            disabled={busy}
            className="btn-ghost h-11 rounded-2xl text-[13px] disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0 fill-current text-ink-900" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.85c.66-.82 1.11-1.96.99-3.1-.96.04-2.11.64-2.8 1.45-.6.69-1.13 1.83-.99 2.95 1.07.08 2.15-.55 2.8-1.3" />
            </svg>
            <span>Apple</span>
          </button>
        </div>

        <p className="mt-6 text-center text-[13px] text-ink-500">
          New to Spoken Odyssey?{" "}
          <Link href="/signup" className="font-semibold text-ink-900 underline decoration-ink-900/20 underline-offset-4 transition hover:decoration-ink-900">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
