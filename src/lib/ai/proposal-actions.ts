// Gestiona el ciclo de una actuación sugerida por IA. La interpretación prepara una propuesta y la
// confirmación del usuario es la que crea la tarea.

"use server";

import { z } from "zod";

import {
  revalidatePath,
} from "next/cache";

import {
  requireWorkspace,
} from "@/lib/auth/workspace";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeAssistantQuota } from "@/lib/ai/quota";

import {
  isAssistantEnabled,
} from "@/lib/ai/provider";

import {
  interpretTaskRequest,
} from "@/lib/ai/task-proposal-service";

import {
  proposalRequestSchema,
  type ProposalResult,
  type ConfirmationResult,
} from "@/lib/ai/task-proposal-model";

// Antes de registrar una propuesta, comprueba el expediente, la cuota y la coherencia de los datos que
// interpretó el modelo.
export async function proposeTask(
  input: unknown
): Promise<ProposalResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed =
    proposalRequestSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error:
        "Selecciona un expediente e introduce una solicitud válida.",
    };
  }

  if (!isAssistantEnabled()) {
    return {
      success: false,
      error:
        "El asistente no está disponible.",
    };
  }

  try {
    const { data: item, error: caseError } =
      await supabase
        .from("cases")
        .select(`
          id,
          reference,
          title,
          status,
          archived_at,
          client:clients!inner(archived_at)
        `)
        .eq("org_id", workspace.orgId)
        .eq("id", parsed.data.caseId)
        .is("client.archived_at", null)
        .maybeSingle();

    if (
      caseError ||
      !item ||
      item.archived_at ||
      item.status === "closed"
    ) {
      return {
        success: false,
        error:
          "El expediente no admite nuevas actuaciones.",
      };
    }

    const quotaError = await consumeAssistantQuota(workspace);
    if (quotaError) return { success: false, error: quotaError };

    // El modelo interpreta el borrador después de que se comprueben el expediente y la cuota del
    // despacho.
    const interpretation =
      await interpretTaskRequest(
        parsed.data.question
      );

    if (
      !interpretation.understood ||
      !interpretation.task
    ) {
      return {
        success: false,
        error:
          interpretation.clarification ??
          "No he podido interpretar la actuación. Reformula tu solicitud.",
      };
    }

    const task = interpretation.task;

    if (
      task.due_time &&
      !task.due_date
    ) {
      return {
        success: false,
        error:
          "Debes indicar una fecha para establecer una hora.",
      };
    }

    const {
      data: proposalId,
      error: proposalError,
    } = await createAdminClient().rpc(
      "create_ai_task_proposal",
      {
        p_org_id: workspace.orgId,

        p_user_id: workspace.userId,

        p_case_id: item.id,

        p_title: task.title,

        p_description: task.description,

        p_priority: task.priority,

        p_type: task.type,

        p_due_date: task.due_date,

        p_due_time: task.due_time,
      }
    );

    if (proposalError || !proposalId) {
      const message = proposalError?.message ?? "";

      if (message.includes("AI_PENDING_PROPOSAL_LIMIT")) {
        return {
          success: false,
          error:
            "Tienes demasiadas propuestas pendientes. Espera a que caduquen o descarta las que no necesites.",
        };
      }

      if (message.includes("AI_HOURLY_PROPOSAL_LIMIT")) {
        return {
          success: false,
          error:
            "Has alcanzado el límite temporal de propuestas. Inténtalo más tarde.",
        };
      }

      if (message.includes("CASE_NOT_AVAILABLE")) {
        return { success: false, error: "El expediente ya no admite nuevas actuaciones." };
      }

      if (message.includes("AI_ACCESS_DENIED")) {
        return { success: false, error: "Ya no tienes acceso al despacho." };
      }

      return {
        success: false,
        error:
          "No se pudo registrar la propuesta. Inténtalo de nuevo.",
      };
    }

    return {
      success: true,

      proposal: {
        ...task,

        id: proposalId,

        caseId: item.id,

        caseReference: item.reference,

        caseTitle: item.title,
      },
    };
  } catch {
    return {
      success: false,
      error:
        "No se pudo interpretar la solicitud. Inténtalo de nuevo.",
    };
  }
}

// Delega en Supabase la confirmación idempotente y vuelve a mostrar los listados y el expediente con la
// nueva tarea.
export async function confirmTaskProposal(
  proposalId: string
): Promise<ConfirmationResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (
    !z.string().uuid()
      .safeParse(proposalId).success
  ) {
    return {
      success: false,
      error: "Propuesta no válida.",
    };
  }

  const { data: taskId, error } =
    await supabase.rpc(
      "confirm_ai_task_proposal",
      {
        p_proposal_id: proposalId,
      }
    );

  if (error || !taskId) {
    if (error?.message.includes("PROPOSAL_NOT_PENDING") || error?.message.includes("PROPOSAL_ORIGIN_UNVERIFIED")) {
      return {
        success: false,
        error: "La propuesta ya no está disponible. Recarga el asistente y genera una nueva.",
      };
    }

    const expired =
      error?.message.includes(
        "PROPOSAL_EXPIRED"
      );

    return {
      success: false,
      error: expired
        ? "La propuesta ha caducado. Genera una nueva."
        : "No se pudo confirmar la actuación. Comprueba que el expediente sigue disponible.",
    };
  }

  const { data: task } =
    await supabase
      .from("tasks")
      .select("case_id")
      .eq("org_id", workspace.orgId)
      .eq("id", taskId)
      .maybeSingle();

  revalidatePath("/");
  revalidatePath("/tareas");
  revalidatePath("/agenda");

  if (task) {
    revalidatePath(
      `/expedientes/${task.case_id}`
    );
  }

  return {
    success: true,
    taskId,
  };
}

// La base decide si la propuesta sigue pendiente y pertenece al usuario que la quiere descartar.
export async function discardTaskProposal(
  proposalId: string
) {
  const { supabase } =
    await requireWorkspace();

  if (
    !z.string().uuid()
      .safeParse(proposalId).success
  ) {
    return {
      success: false,
    };
  }

  const { data, error } =
    await supabase.rpc(
      "discard_ai_task_proposal",
      {
        p_proposal_id: proposalId,
      }
    );

  return {
    success: !error && data === true,
  };
}
