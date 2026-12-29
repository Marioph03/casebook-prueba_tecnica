import { z } from "zod";
import { readWorkspace } from "@/lib/auth/workspace";
import {
  maximumSearchLength,
  minimumSearchLength,
  normalizeSearchQuery,
  searchCategories,
} from "@/lib/search/model";
import { searchWorkspace } from "@/lib/search/workspace-search";
import { createClient } from "@/lib/supabase/server";

// Primero acotamos lo que llega en el cuerpo. Después, la consulta ya normalizada debe respetar
// los mismos límites que conoce el diálogo.
const requestSchema = z.strictObject({
  query: z.string().max(512)
    .transform(normalizeSearchQuery)
    .pipe(z.string().min(minimumSearchLength).max(maximumSearchLength)),
  category: z.enum(searchCategories),
});

// Los resultados pertenecen a un despacho, así que la respuesta se marca como privada incluso
// cuando contiene un error.
const headers = { "Cache-Control": "private, no-store" };

// La consulta viaja en el cuerpo para que nombres e identificadores queden fuera de la URL.
export async function POST(request: Request) {
  try {
    // La organización sale de la sesión. El formulario solo puede indicar qué buscar y en qué categoría.
    const supabase = await createClient();
    const workspace = await readWorkspace(supabase);

    if (!workspace) {
      return Response.json({ error: "Tu sesión ya no está disponible." }, { status: 401, headers });
    }

    const input = requestSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) {
      return Response.json({ error: "Revisa los datos de la búsqueda." }, { status: 400, headers });
    }

    const { query, category } = input.data;
    // La señal de la petición permite cancelar la consulta si la conexión se cierra.
    const results = await searchWorkspace({ supabase, workspace }, query, category, request.signal);
    return Response.json({ results }, { headers });
  } catch {
    return Response.json(
      { error: "No se pudo completar la búsqueda. Inténtalo de nuevo." },
      { status: 503, headers },
    );
  }
}
