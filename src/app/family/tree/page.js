"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthProvider";
import { getFamilyCircleDetails } from "@/services/backend";
import FamilyTreeCanvas from "../components/FamilyTreeCanvas";

export default function FamilyTreePage() {
  const auth = useAuth();
  const [userToken, setUserToken] = useState(null);
  const [currentCircleId, setCurrentCircleId] = useState(null);

  useEffect(() => {
    async function initTokenAndCircle() {
      let token = null;
      if (auth.getToken) {
        try { token = await auth.getToken(); } catch (_) {}
      }
      if (!token) token = localStorage.getItem("spokenOdysseyToken") || localStorage.getItem("token");

      if (token) {
        setUserToken(token);
        const circleDetails = await getFamilyCircleDetails(token).catch(() => null);
        const cId = circleDetails?.id || circleDetails?.data?.id || circleDetails?.familyCircleId;
        if (cId) setCurrentCircleId(cId);
      }
    }
    initTokenAndCircle();
  }, [auth.isAuthenticated]);

  return (
    <div className="w-full max-w-5xl pb-24 animation-fade-in relative min-h-screen px-4 py-8">
      {/* Header */}
      <header className="mb-10 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink-900 font-serif">
            Family Tree Canvas
          </h1>
          <p className="mt-1 text-sm font-medium leading-relaxed text-ink-500">
            Explore generational layers and connect family memories across generations.
          </p>
        </div>
        <Link href="/family" className="h-10 w-10 flex items-center justify-center rounded-full bg-ink-100 hover:bg-ink-200 transition-colors text-ink-600">
          <ArrowLeft size={20} />
        </Link>
      </header>

      {/* Main Tree Card */}
      <section className="bg-white border border-ink-200 rounded-3xl p-6 md:p-10 shadow-sm relative overflow-hidden">
        <FamilyTreeCanvas
          circleId={currentCircleId}
          userToken={userToken}
          currentUserId={auth.user?.id || auth.user?.uid}
        />
      </section>
    </div>
  );
}
