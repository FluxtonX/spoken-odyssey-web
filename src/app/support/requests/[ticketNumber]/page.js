import { redirect } from "next/navigation";

// Compatibility for older support emails that linked to /support/requests/:number.
// The account inbox enforces login and returns signed-out users here after login.
export default async function LegacySupportRequestPage({ params }) {
  const { ticketNumber } = await params;
  redirect(`/support?ticket=${encodeURIComponent(ticketNumber)}`);
}
