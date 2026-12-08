import { redirect } from "next/navigation";

// Shared family memories live in the "Shared memories" tab of the Family page,
// which shows real data. Keep this old URL working.
export default function FamilySharedMemoriesRedirect() {
  redirect("/family?tab=Shared%20Memories");
}
