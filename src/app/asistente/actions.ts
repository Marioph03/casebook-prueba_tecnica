// Recibe las consultas del chat en el servidor. Comprueba el acceso, valida la pregunta y consume la
// cuota del despacho antes de pedir una respuesta.

"use server";

import {
  requireWorkspace,
} from "@/lib/auth/workspace";

import {
  assistantRequestSchema,
  type AssistantResult,
} from "@/lib/ai/assistant-model";

import {
  generateAssistantAnswer,
} from "@/lib/ai/assistant-service";

import {
  isAssistantEnabled,
} from "@/lib/ai/provider";

// La cuota se consume en el servidor antes de realizar la llamada al modelo, usando la organización de
// la sesión.
export async function askAssistant(
  input: unknown
): Promise<AssistantResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed =
    assistantRequestSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,

      error:
        "Introduce una consulta válida de entre 3 y 1000 caracteres.",
    };
  }

  if (!isAssistantEnabled()) {
    return {
      success: false,

      error:
        "El asistente de inteligencia artificial no está disponible.",
    };
  }

  try {
    const { data: allowed, error } =
      await supabase.rpc(
        "consume_ai_request",
        {
          p_org_id: workspace.orgId,
        }
      );

    if (error) {
      return {
        success: false,

        error:
          "No se pudo verificar el límite de consultas.",
      };
    }

    if (!allowed) {
      return {
        success: false,

        error:
          "Se ha alcanzado el límite diario de consultas del despacho.",
      };
    }

    return await generateAssistantAnswer(parsed.data);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CASE_NOT_AVAILABLE"
    ) {
      return {
        success: false,

        error:
          "El expediente seleccionado no está disponible.",
      };
    }

    return {
      success: false,

      error:
        "No se pudo generar la respuesta. Inténtalo de nuevo más tarde.",
    };
  }
}