import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  if (!supabase) {
    redirect("/admin/login?setup=required");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const { data: settings } = await supabase
    .from("business_settings")
    .select("owner_name")
    .eq("id", 1)
    .maybeSingle();

  const ownerName = settings?.owner_name || "Muhammad Yasir Arfat";
  const userEmail = user.email || "admin@rehmanagro.pk";

  return (
    <AdminShell ownerName={ownerName} userEmail={userEmail}>
      {children}
    </AdminShell>
  );
}
