import "./globals.css";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import NavBar from "@/components/navigation/NavBar";
import LayoutShell from "@/components/layout/LayoutShell";
import { AuthProvider } from "@/context/AuthProvider";
import MfaVerificationModal from "@/components/modals/MfaVerificationModal";
import { GOOGLE_FONTS_LINK } from "@/data/postFonts";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata = {
  title: "Spoken Odyssey — Preserve Your Family's Voice Forever",
  description: "A private, generational oral history vault to capture, organize, and preserve your family's most precious stories, voices, and memories.",
  icons: {
    icon: "/odysseyIcon.png",
  },
};

export const viewport = {
  themeColor: "#0B0E24",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${instrumentSerif.variable}`}>
      <head>
        <meta name="color-scheme" content="light" />
        <link rel="icon" href="/odysseyIcon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Post-composer font choices (user-selectable memory fonts) */}
        <link href={GOOGLE_FONTS_LINK} rel="stylesheet" />
      </head>
      <body className="antialiased bg-[var(--background)] font-sans">
        <AuthProvider>
          <MfaVerificationModal />
          <LayoutShell>
            <NavBar />
            {children}
          </LayoutShell>
        </AuthProvider>
      </body>
    </html>
  );
}
