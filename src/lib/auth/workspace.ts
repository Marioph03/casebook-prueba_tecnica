import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export async function readWorkspace(supabase: ServerClient) {
  // Check with the Auth server; do not authorize from a decoded cookie alone.
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: memberships, error: membershipError } = await supabase
    .from("memberships")
    .select("org_id, role")
    .eq("user_id", user.id)
    .eq("active", true)
    .limit(2);

  // The first demo supports exactly one active workspace per account.
  // Don't select an arbitrary organization if there are multiple.
  if (membershipError || memberships?.length !== 1) return null;

  const membership = memberships[0];
  const [profile, organization] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle(),
    supabase.from("organizations").select("id, name").eq("id", membership.org_id).maybeSingle(),
  ]);

  if (profile.error || organization.error || !profile.data || !organization.data) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    name: profile.data.display_name as string,
    orgId: organization.data.id as string,
    organizationName: organization.data.name as string,
    role: membership.role as "admin" | "lawyer",
  };
}

// Call this again in future protected pages, server actions and route handlers.
// RLS remains active for every database operation.
export async function requireWorkspace() {
  const supabase = await createClient();
  const workspace = await readWorkspace(supabase);
  if (!workspace) redirect("/login");
  return { supabase, workspace };
}
