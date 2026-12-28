// Inicia y cierra la sesión de Supabase. Tras el acceso, comprueba que la cuenta tenga un perfil y
// pertenezca a un despacho disponible.

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readWorkspace } from "@/lib/auth/workspace";
import { z } from "zod";

export type LoginState = { error: string | null };

// El servidor revisa que el correo y la contraseña tengan el formato esperado antes de llamar a Supabase.
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1),
});

export async function login(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Introduce un correo válido y tu contraseña." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // El límite de intentos tiene su propio mensaje para que el usuario sepa cuándo volver a probar.
    if (error.status === 429) {
      return { error: "Demasiados intentos. Espera un momento antes de volver a probar." };
    }
    return { error: "No se ha podido iniciar sesión. Revisa las credenciales." };
  }

  // Tener cuenta en Supabase solo es el primer paso. Si falta un despacho activo, se cierra la sesión recién iniciada.
  const workspace = await readWorkspace(supabase);
  if (!workspace) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Tu cuenta no tiene acceso a un despacho disponible." };
  }

  redirect("/");
}

// Cierra la sesión de este navegador y vuelve al acceso.
export async function logout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new Error("No se ha podido cerrar la sesión. Inténtalo de nuevo.");
  }
  redirect("/login");
}
