import {personal} from "@/lib/profile/personal";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { PreferencesClient } from "./PreferencesClient";

export default async function PreferencesPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");
  const saved=await personal(userId);
  return <PreferencesClient account={userId} saved={saved.currency}/>;
}
