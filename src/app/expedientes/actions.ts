"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

export type CaseActionState = {
  error: string | null;
  fields?: Record<string, string[] | undefined>;
};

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

    redirect("/expedientes");
  }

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
  revalidatePath(`/clientes/${data.client_id}`);

  redirect("/expedientes");
}