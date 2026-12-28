// Da de alta y edita los datos generales del expediente. Comprueba los permisos, valida las fechas y
// evita sobrescribir una edición concurrente.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

export type CaseActionState = {
  error: string | null;
  fields?: Record<string, string[] | undefined>;
};

// El servidor valida los datos jurídicos admitidos antes de construir la operación de escritura.
const schema = z.object({
  client_id: z.string().uuid("Selecciona un cliente válido"),

  title: z.string()
    .trim()
    .min(1, "El título es obligatorio")
    .max(180),

  jurisdiction: z.enum([
    "civil",
    "labor",
    "criminal",
    "commercial",
    "administrative_litigation",
    "administrative",
    "other",
  ]),

  subject: z.string().trim().max(120),
  description: z.string().trim().max(8000),
  phase: z.string().trim().max(120),
  opposing_party: z.string().trim().max(150),
  court: z.string().trim().max(150),
  court_case_number: z.string().trim().max(80),
  nig: z.string().trim().max(80),

  opened_on: z.iso.date("Introduce una fecha válida"),
});

const idSchema = z.string().uuid();

const versionSchema = z.coerce
  .number()
  .int()
  .min(1);

// La apertura se compara con el día de Madrid para que el resultado no dependa de la zona horaria del servidor.
function todayInMadrid() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

// Guardar cubre el alta y la edición. Solo la edición necesita el identificador y la versión de un expediente previo.
export async function saveCase(
  _state: CaseActionState,
  form: FormData
): Promise<CaseActionState> {
  const { supabase, workspace } = await requireWorkspace();

  const rawId = form.get("id");

  const isEditing =
    typeof rawId === "string" && rawId !== "";

  const id = isEditing
    ? idSchema.safeParse(rawId)
    : null;

  const version = isEditing
    ? versionSchema.safeParse(form.get("version"))
    : null;

  if (isEditing && (!id?.success || !version?.success)) {
    return { error: "Expediente no válido." };
  }

  const parsed = schema.safeParse(
    Object.fromEntries(
      Object.keys(schema.shape).map((key) => [
        key,
        form.get(key),
      ])
    )
  );

  if (!parsed.success) {
    return {
      error: "Revisa los campos indicados.",
      fields: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  if (data.opened_on > todayInMadrid()) {
    return {
      error: "La fecha de apertura no puede ser futura.",
      fields: {
        opened_on: ["Selecciona una fecha válida."],
      },
    };
  }

  const idValue = id?.success ? id.data : null;

  const versionValue = version?.success
    ? version.data
    : null;

  const payload = {
    title: data.title,
    jurisdiction: data.jurisdiction,
    subject: data.subject || null,
    description: data.description || null,
    phase: data.phase || null,
    opposing_party: data.opposing_party || null,
    court: data.court || null,
    court_case_number: data.court_case_number || null,
    nig: data.nig || null,
    opened_on: data.opened_on,
  };

  // La edición comprueba de nuevo el estado, el cliente vinculado y la versión, aunque el formulario ya estuviera abierto.
  if (idValue && versionValue !== null) {
    const { data: existing, error: existingError } =
      await supabase
        .from("cases")
        .select("id, client_id, status, archived_at, version")
        .eq("org_id", workspace.orgId)
        .eq("id", idValue)
        .maybeSingle();

    if (existingError || !existing) {
      return {
        error: "No se encontró el expediente.",
      };
    }

    if (existing.archived_at || existing.status === "closed") {
      return {
        error: "El expediente no está disponible para su edición.",
      };
    }

    if (existing.version !== versionValue) {
      return {
        error: "El expediente ha cambiado. Recarga la página.",
      };
    }

    if (existing.client_id !== data.client_id) {
      return {
        error: "No se puede cambiar el cliente del expediente.",
      };
    }

    // Si alguien archiva, cierra o modifica el expediente entre la lectura y la escritura, esta consulta deja de encontrarlo.
    const { data: updated, error } = await supabase
      .from("cases")
      .update(payload)
      .eq("org_id", workspace.orgId)
      .eq("id", idValue)
      .eq("version", versionValue)
      .is("archived_at", null)
      .neq("status", "closed")
      .select("id")
      .maybeSingle();

    if (error || !updated) {
      return {
        error: "No se pudo actualizar el expediente. Recarga la página e inténtalo de nuevo.",
      };
    }

    revalidatePath("/");
    revalidatePath("/expedientes");
    revalidatePath(`/expedientes/${idValue}/editar`);
    revalidatePath(`/clientes/${data.client_id}`);

    revalidatePath(`/expedientes/${idValue}`);
    redirect(`/expedientes/${idValue}`);
  }

  // Para dar de alta un expediente, el cliente debe pertenecer al mismo despacho y seguir disponible.
  const { data: client, error: clientError } =
    await supabase
      .from("clients")
      .select("id")
      .eq("org_id", workspace.orgId)
      .eq("id", data.client_id)
      .is("archived_at", null)
      .maybeSingle();

  if (clientError || !client) {
    return {
      error: "El cliente seleccionado no está disponible.",
    };
  }

  // El expediente queda asignado a quien lo crea. La base genera la referencia y aplica las reglas del alta.
  const { data: created, error } = await supabase
    .from("cases")
    .insert({
      org_id: workspace.orgId,
      client_id: data.client_id,
      assigned_to: workspace.userId,
      ...payload,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      error: "No se pudo crear el expediente. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/");
  revalidatePath("/expedientes");
  // La ficha del cliente también muestra expedientes y debe reflejar el alta.
  revalidatePath(`/clientes/${data.client_id}`);

  revalidatePath(`/expedientes/${idValue}`);
  redirect(`/expedientes/${created.id}`);
}