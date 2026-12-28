// Aplica cambios de estado, archivo y restauración en expedientes. Comprueba el permiso, el estado
// actual y el motivo antes de escribir.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import {
  caseTransitions,
  requiresTransitionReason,
  type CaseStatus,
} from "@/lib/cases/model";

export interface LifecycleState {
  error: string | null;
  success: string | null;
}

const schema = z.object({
  id: z.string().uuid(),
  version: z.coerce.number().int().min(1),

  operation: z.enum([
    "transition",
    "archive",
    "restore",
  ]),

  status: z.enum([
    "open",
    "in_progress",
    "on_hold",
    "closed",
  ]).optional(),

  reason: z.string().trim().max(500).optional(),
});

function failure(message: string): LifecycleState {
  return {
    error: message,
    success: null,
  };
}

// Prepara solo los campos de la acción elegida y comprueba la versión antes de aplicar el cambio.
export async function updateCaseLifecycle(
  _state: LifecycleState,
  form: FormData
): Promise<LifecycleState> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = schema.safeParse({
    id: form.get("id"),
    version: form.get("version"),
    operation: form.get("operation"),
    status: form.get("status") || undefined,
    reason: form.get("reason") || undefined,
  });

  if (!parsed.success) {
    return failure("Los datos de la operación no son válidos.");
  }

  const data = parsed.data;

  const { data: item, error: readError } =
    await supabase
      .from("cases")
      .select(`
        id,
        client_id,
        status,
        archived_at,
        transition_reason,
        version
      `)
      .eq("org_id", workspace.orgId)
      .eq("id", data.id)
      .maybeSingle();

  if (readError || !item) {
    return failure("No se encontró el expediente.");
  }

  if (item.version !== data.version) {
    return failure(
      "El expediente ha cambiado. Recarga la página."
    );
  }

  const currentStatus = item.status as CaseStatus;

  // Cada operación escribe únicamente los campos necesarios para el cambio de estado, archivo o
  // restauración.
  let payload: {
    status?: CaseStatus;
    transition_reason?: string | null;
    archived_at?: string | null;
  } = {};

  let message = "";

  switch (data.operation) {
    case "transition": {
      if (item.archived_at) {
        return failure(
          "Debes restaurar el expediente antes de cambiar su estado."
        );
      }

      if (
        !data.status ||
        !caseTransitions[currentStatus].includes(data.status)
      ) {
        return failure(
          "La transición de estado no está permitida."
        );
      }

      const needsReason = requiresTransitionReason(
        currentStatus,
        data.status
      );

      if (needsReason && !data.reason) {
        return failure(
          "Debes indicar el motivo de la operación."
        );
      }

      if (
        needsReason &&
        data.reason === item.transition_reason
      ) {
        return failure(
          "Introduce un motivo específico para esta nueva operación."
        );
      }

      if (currentStatus === "closed") {
        const { data: client, error: clientError } =
          await supabase
            .from("clients")
            .select("id, archived_at")
            .eq("org_id", workspace.orgId)
            .eq("id", item.client_id)
            .maybeSingle();

        if (clientError || !client) {
          return failure(
            "No se pudo comprobar el cliente asociado."
          );
        }

        if (client.archived_at) {
          return failure(
            "Debes restaurar el cliente antes de reabrir el expediente."
          );
        }
      }

      payload = {
        status: data.status,
        transition_reason: needsReason
          ? data.reason!
          : null,
      };

      message =
        data.status === "closed"
          ? "Expediente cerrado correctamente."
          : currentStatus === "closed"
            ? "Expediente reabierto correctamente."
            : "Estado actualizado correctamente.";

      break;
    }

    case "archive": {
      if (
        item.archived_at ||
        currentStatus !== "closed"
      ) {
        return failure(
          "Solo se pueden archivar expedientes cerrados."
        );
      }

      payload = {
        archived_at: new Date().toISOString(),
      };

      message = "Expediente archivado correctamente.";

      break;
    }

    case "restore": {
      if (!item.archived_at) {
        return failure(
          "El expediente no está archivado."
        );
      }

      payload = {
        archived_at: null,
      };

      message = "Expediente restaurado correctamente.";

      break;
    }
  }

  const { data: updated, error: updateError } =
    await supabase
      .from("cases")
      .update(payload)
      .eq("org_id", workspace.orgId)
      .eq("id", data.id)
      .eq("version", data.version)
      .select("id")
      .maybeSingle();

  if (updateError || !updated) {
    return failure(
      "No se pudo completar la operación. Comprueba los permisos y recarga la página."
    );
  }

  revalidatePath("/");
  revalidatePath("/expedientes");
  revalidatePath(`/expedientes/${data.id}`);
  revalidatePath(`/expedientes/${data.id}/editar`);
  revalidatePath(`/clientes/${item.client_id}`);

  return {
    error: null,
    success: message,
  };
}