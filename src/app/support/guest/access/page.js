import { Suspense } from "react";
import SupportCenter from "../../SupportCenter";

export const metadata = {
  title: "Secure support access | Spoken Odyssey",
  robots: { index: false, follow: false },
};

export default function GuestSupportAccessPage() {
  return <Suspense fallback={<main aria-busy="true">Loading secure support…</main>}><SupportCenter /></Suspense>;
}
