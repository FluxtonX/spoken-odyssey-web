import { Suspense } from "react";
import SupportCenter from "./SupportCenter";

export const metadata = {
  title: "Support Center | Spoken Odyssey",
  description: "Contact Spoken Odyssey support and manage your support requests.",
};

export default function SupportPage() {
  return <Suspense fallback={<main aria-busy="true">Loading support…</main>}><SupportCenter /></Suspense>;
}
