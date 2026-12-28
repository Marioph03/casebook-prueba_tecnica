// Resuelve la sesión de Supabase en un usuario con perfil y despacho activo. Las páginas y acciones
// privadas comparten esta comprobación.

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// Una sesión válida se convierte en un contexto de trabajo cuando tiene perfil y un despacho activo.
export async function readWorkspace(supabase: ServerClient) {
  // Consultamos al servidor de autenticación para comprobar que la sesión sigue siendo válida.
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: memberships, error: membershipError } = await supabase
    .from("memberships")
    .select("org_id, role, profile:profiles(display_name), organization:organizations(name)")
    .eq("user_id", user.id)
    .eq("active", true)
    .limit(2)
    .overrideTypes<{
      org_id: string;
      role: "admin" | "lawyer";
      profile: { display_name: string } | null;
      organization: { name: string } | null;
    }[], { merge: false }>();

  // Cada cuenta de la demo debe tener exactamente un despacho activo para poder entrar.
  if (membershipError || memberships?.length !== 1) return null;

  const { org_id, role, profile, organization } = memberships[0];
  if (!profile || !organization) return null;

  return {
    userId: user.id,
    email: user.email ?? "",
    name: profile.display_name,
    orgId: org_id,
    organizationName: organization.name,
    role,
  };
}

// Las páginas y acciones protegidas comparten esta comprobación de acceso al despacho.
export async function requireWorkspace() {
  const supabase = await createClient();
  const workspace = await readWorkspace(supabase);
  if (!workspace) redirect("/login");
  return { supabase, workspace };
}

export type WorkspaceContext = Awaited<ReturnType<typeof requireWorkspace>>;
