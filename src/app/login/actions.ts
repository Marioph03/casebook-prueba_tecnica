"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readWorkspace } from "@/lib/auth/workspace";
import { z } from "zod";

export type LoginState = { error: string | null };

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
    if (error.status === 429) {
      return { error: "Demasiados intentos. Espera un momento antes de volver a probar." };
    }
    return { error: "No se ha podido iniciar sesión. Revisa las credenciales." };
  }

  const workspace = await readWorkspace(supabase);
  if (!workspace) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Tu cuenta no tiene acceso a un despacho disponible." };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    throw new Error("No se ha podido cerrar la sesión. Inténtalo de nuevo.");
  }
  redirect("/login");
}
