import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS } from "@/lib/queries/documents";
import { SettingsClient } from "@/components/admin/settings/settings-client";
import type { BusinessSettings, Signature } from "@/types/database";

export const metadata = {
  title: "Settings",
};

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  let settings: BusinessSettings = DEFAULT_SETTINGS;
  let signatures: Signature[] = [];

  if (supabase) {
    const [settingsRes, sigsRes] = await Promise.all([
      supabase.from("business_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("signatures").select("*").order("created_at", { ascending: true }),
    ]);

    if (settingsRes.data) settings = settingsRes.data as BusinessSettings;
    signatures = (sigsRes.data ?? []) as Signature[];
  }

  return <SettingsClient initialSettings={settings} initialSignatures={signatures} />;
}
