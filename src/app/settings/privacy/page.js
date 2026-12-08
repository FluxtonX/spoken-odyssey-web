import { redirect } from "next/navigation";

// This section lives inside the main Settings page; keep the old URL working.
export default function SettingsPrivacyRedirect() {
  redirect("/settings?section=privacy");
}
