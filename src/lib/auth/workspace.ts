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
    .select("org_id, role")
    .eq("user_id", user.id)
    .eq("active", true)
    .limit(2);

  // Cada cuenta de la demo debe tener exactamente un despacho activo para poder entrar.
  if (membershipError || memberships?.length !== 1) return null;

  const membership = memberships[0];
  // El perfil aporta el nombre del usuario y la organización aporta el nombre que se muestra en el menú lateral.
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

// Las páginas y acciones protegidas comparten esta comprobación de acceso al despacho.
export async function requireWorkspace() {
  const supabase = await createClient();
  const workspace = await readWorkspace(supabase);
  if (!workspace) redirect("/login");
  return { supabase, workspace };
}
