// Adapta el cliente autenticado de Supabase a las cookies de Next.js. Las consultas quedan asociadas a
// la sesión de la petición.

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

// Crea un cliente de Supabase para el usuario de la petición. Las políticas de acceso de la base se aplican con su sesión.
export async function createClient() {
  // Supabase usa la hora de la petición para comprobar si la sesión sigue vigente.
  await connection();
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables");
  }

  return createServerClient(url, key, {
    // El adaptador conecta las cookies de Supabase con las de Next.js para conservar la sesión entre peticiones.
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // El proxy se encarga de escribir las cookies cuando la petición viene de un componente de servidor.
        }
      },
    },
  });
}
