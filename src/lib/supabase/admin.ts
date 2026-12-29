// Crea el cliente de Supabase reservado para operaciones de servidor que necesitan permisos elevados.
// Su credencial queda en el entorno del servidor.

import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Falta la configuración privada de Supabase."
    );
  }

  // Este cliente se usa para operaciones puntuales del servidor. No guarda sesiones de usuario ni
  // interpreta enlaces de autenticación.
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}