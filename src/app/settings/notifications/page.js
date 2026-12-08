import { redirect } from "next/navigation";

// This section lives inside the main Settings page; keep the old URL working.
export default function SettingsNotificationsRedirect() {
  redirect("/settings?section=notifications");
}
