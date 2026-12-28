// Recibe las actuaciones manuales del expediente y las guarda mediante la operación de Supabase que
// también registra su auditoría.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

export interface EventActionState {
  error: string | null;
  success: string | null;
  eventId?: string;
}

const schema = z.object({
  case_id: z.string().uuid(),

  event_type: z.enum([
    "manual.note",
    "manual.call",
    "manual.meeting",
    "manual.email",
    "manual.hearing",
    "manual.communication",
    "manual.other",
  ]),

  title: z.string()
    .trim()
    .min(1, "El título es obligatorio.")
    .max(160),

  description: z.string()
    .trim()
    .max(4000),
});

// La operación comprueba el expediente y delega en la base de datos el guardado conjunto del evento y
// su auditoría.
export async function createCaseEvent(
  _state: EventActionState,
  form: FormData
): Promise<EventActionState> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = schema.safeParse({
    case_id: form.get("case_id"),
    event_type: form.get("event_type"),
    title: form.get("title"),
    description: form.get("description"),
  });

  if (!parsed.success) {
    return {
      error: "Revisa los datos de la actuación.",
      success: null,
    };
  }

  const data = parsed.data;

  const { data: item, error: caseError } =
    await supabase
      .from("cases")
      .select("id, status, archived_at")
      .eq("org_id", workspace.orgId)
      .eq("id", data.case_id)
      .maybeSingle();

  if (caseError || !item) {
    return {
      error: "No se encontró el expediente.",
      success: null,
    };
  }

  if (item.archived_at || item.status === "closed") {
    return {
      error: "El expediente no admite nuevas actuaciones.",
      success: null,
    };
  }

  const { data: eventId, error } = await supabase.rpc(
    "add_case_event",
    {
      p_org_id: workspace.orgId,
      p_case_id: data.case_id,
      p_event_type: data.event_type,
      p_title: data.title,
      p_description: data.description || null,
    }
  );

  if (error || !eventId) {
    return {
      error: "No se pudo registrar la actuación.",
      success: null,
    };
  }

  revalidatePath(`/expedientes/${data.case_id}`);
  revalidatePath("/");

  return {
    error: null,
    success: "Actuación registrada correctamente.",
    eventId: String(eventId),
  };
}