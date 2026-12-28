// Renueva la sesión antes de servir las rutas a las que se aplica. Propaga las cookies renovadas y
// conserva la respuesta privada.

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Este paso se ejecuta antes de servir una página para mantener al día la sesión de Supabase.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables");
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      // Las cookies renovadas deben llegar tanto a la página que se está procesando como al navegador.
      setAll(cookiesToSet, headers = {}) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, String(value));
        }
      },
    },
  });

  // Se comprueba la sesión aquí. Cada consulta sigue sujeta a los permisos de la base.
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

// Los archivos estáticos se sirven directamente para evitar una comprobación de sesión por cada imagen o estilo.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
