// Recibe al usuario cuando abre un enlace de confirmación de correo. Intercambia el código de Supabase
// por la sesión correspondiente y vuelve a Ajustes con un resultado.

import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// La URL de regreso es fija y el código, si existe, se intercambia en el servidor con el cliente que
// conoce las cookies de Supabase.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const destination = new URL("/ajustes", request.url);
  const code = params.get("code");

  if (params.has("error") || params.has("error_code")) {
    destination.searchParams.set("correo", "error");
  } else if (code) {
    const supabase = await createClient();
    const flowId = params.get("sb_flow_id");
    const { error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined
    );
    destination.searchParams.set("correo", error ? "error" : "confirmado");
  } else {
    destination.searchParams.set("correo", "pendiente");
  }

  return NextResponse.redirect(destination);
}
