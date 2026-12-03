"use client";

import React from "react";

/**
 * DashboardBackground — calm canvas for the signed-in app: a neutral base with a
 * faint brand aurora along the top edge and a whisper of grain for depth.
 */
export default function DashboardBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-full w-full overflow-hidden bg-canvas">
      <div className="absolute -top-[30%] left-[10%] h-[60%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(74,58,255,0.10),transparent)] blur-2xl" />
      <div className="absolute -top-[25%] right-[-10%] h-[50%] w-[45%] rounded-full bg-[radial-gradient(closest-side,rgba(47,107,255,0.08),transparent)] blur-2xl" />
      <div className="absolute inset-0 opacity-[0.025] mix-blend-multiply bg-noise" />
    </div>
  );
}
