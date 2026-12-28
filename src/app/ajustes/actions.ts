// Guarda los cambios de perfil de la cuenta autenticada. El nombre se escribe en profiles y Supabase
// Auth se encarga del correo y de la contraseña.

"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspace";

export type SettingsResult =
  | { success: boolean; message: string }
  | null;

const nameSchema = z.string().trim().min(1).max(100);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
// La contraseña se valida tal como se escribió. Los espacios pueden formar parte de una contraseña.
const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  confirmation: z.string().min(1),
});

// El identificador del perfil sale de la sesión, de modo que el formulario solo puede editar el nombre
// de quien lo envía.
export async function saveProfileName(
  _previous: SettingsResult,
  formData: FormData
): Promise<SettingsResult> {
  const { supabase, workspace } = await requireWorkspace();
  const parsed = nameSchema.safeParse(formData.get("name"));

  if (!parsed.success) {
    return { success: false, message: "Introduce un nombre de entre 1 y 100 caracteres." };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data })
    .eq("user_id", workspace.userId)
    .select("user_id")
    .maybeSingle();

  if (error || !data) {
    return { success: false, message: "No se pudo guardar el nombre. Inténtalo de nuevo." };
  }

  revalidatePath("/", "layout");
  return { success: true, message: "Nombre actualizado." };
}

// Supabase inicia la confirmación del nuevo correo. La ficha solo refleja el cambio efectivo cuando
// Auth lo confirma.
export async function requestEmailChange(
  _previous: SettingsResult,
  formData: FormData
): Promise<SettingsResult> {
  const { supabase, workspace } = await requireWorkspace();
  const parsed = emailSchema.safeParse(formData.get("email"));

  if (!parsed.success) {
    return { success: false, message: "Introduce un correo electrónico válido." };
  }

  if (parsed.data === workspace.email.toLowerCase()) {
    return { success: false, message: "Ese correo ya es el de tu cuenta." };
  }

  // El enlace confirmará el correo y volverá a Ajustes en el sitio desde el que se hizo la petición.
  const origin = (await headers()).get("origin");
  const site = origin && URL.canParse(origin) ? new URL(origin) : null;

  if (!site || !["http:", "https:"].includes(site.protocol)) {
    return { success: false, message: "No se pudo iniciar el cambio de correo desde esta página." };
  }

  const { data, error } = await supabase.auth.updateUser(
    { email: parsed.data },
    { emailRedirectTo: new URL("/ajustes/confirmar-correo", site).toString() }
  );

  if (error || !data.user) {
    return {
      success: false,
      message: error?.status === 429
        ? "Se han solicitado demasiados cambios. Inténtalo más tarde."
        : "No se pudo solicitar el cambio de correo. Inténtalo de nuevo.",
    };
  }

  // Un correo distinto en la respuesta indica que Supabase todavía está esperando la confirmación.
  if (data.user.email === parsed.data) {
    revalidatePath("/ajustes");
    return { success: true, message: "Correo actualizado." };
  }

  return {
    success: true,
    message: "Revisa las bandejas de entrada del correo actual y del nuevo y sigue los enlaces de confirmación.",
  };
}

// Comprueba que ambas copias coincidan y vuelve a verificar la cuenta antes de pedir a Supabase el
// cambio de contraseña.
export async function changePassword(
  _previous: SettingsResult,
  formData: FormData
): Promise<SettingsResult> {
  const { supabase, workspace } = await requireWorkspace();
  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmation: formData.get("confirmation"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Completa los tres campos. La nueva contraseña debe tener al menos 8 caracteres.",
    };
  }

  const { currentPassword, newPassword, confirmation } = parsed.data;
  if (newPassword !== confirmation) {
    return { success: false, message: "La nueva contraseña y su confirmación no coinciden." };
  }
  if (newPassword === currentPassword) {
    return { success: false, message: "Elige una contraseña distinta de la actual." };
  }
  if (!workspace.email) {
    return { success: false, message: "La cuenta no tiene un correo para verificar la contraseña." };
  }

  // Verifica la contraseña con Auth antes de actualizarla, también si el proyecto no exige esa comprobación.
  const { data: session, error: verifyError } = await supabase.auth.signInWithPassword({
    email: workspace.email,
    password: currentPassword,
  });

  if (verifyError || session.user?.id !== workspace.userId) {
    return {
      success: false,
      message: verifyError?.status === 429
        ? "Demasiados intentos. Espera un momento antes de volver a probar."
        : verifyError?.code === "invalid_credentials"
          ? "La contraseña actual es incorrecta."
          : "No se pudo verificar tu contraseña actual. Inténtalo de nuevo.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword,
    password: newPassword,
  });

  if (error?.code === "weak_password") {
    return { success: false, message: "La nueva contraseña no cumple los requisitos de seguridad." };
  }
  if (error?.code === "same_password") {
    return { success: false, message: "Elige una contraseña distinta de la actual." };
  }
  if (error) {
    return { success: false, message: "No se pudo cambiar la contraseña. Inténtalo de nuevo." };
  }

  return { success: true, message: "Contraseña actualizada." };
}
