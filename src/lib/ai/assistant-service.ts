// Combina la recuperación de fuentes, la llamada al modelo y la validación de referencias. Solo
// devuelve al chat fuentes que pertenecen al contexto de esa consulta.

import "server-only";

import type { WorkspaceContext } from "@/lib/auth/workspace";

import {
  generateText,
  NoObjectGeneratedError,
  Output,
} from "ai";

import {
  getAssistantModel,
  isAssistantEnabled,
} from "./provider";

import {
  modelResponseSchema,
  type AssistantRequest,
  type AssistantResult,
} from "./assistant-model";

import {
  retrieveAssistantContext,
} from "./retrieval";

import {
  ASSISTANT_SYSTEM_PROMPT,
} from "./system-prompt";
import { consumeAssistantQuota } from "./quota";
import { buildGroundedAnswer, sourceMaterial } from "./grounding";

// Recupera primero las fuentes autorizadas. Luego valida que el modelo cite fuentes existentes y limita
// a un reintento las respuestas sin referencias verificables.
export async function generateAssistantAnswer(
  request: AssistantRequest,
  workspaceContext: WorkspaceContext,
): Promise<AssistantResult> {
  if (!isAssistantEnabled()) {
    throw new Error("AI_DISABLED");
  }

  const context =
    await retrieveAssistantContext(request, workspaceContext);

  if (context.recordAnswer) {
    return { success: true, data: context.recordAnswer };
  }

  // Sin fuentes disponibles, no hace falta consultar al proveedor.

  if (!context.sources.length) {
    return {
      success: true,
      data: {
        answer:
          "No he encontrado información suficiente en los documentos o registros disponibles para responder a esta consulta.",

        insufficientInformation: true,

        sources: [],

        warnings: context.warnings,
      },
    };
  }

  const quotaError = await consumeAssistantQuota(workspaceContext.workspace);
  if (quotaError) return { success: false, error: quotaError };

  const currentDate =
    new Intl.DateTimeFormat("es-ES", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Europe/Madrid",
    }).format(new Date());

  // El modelo recibe una representación acotada del contexto y los identificadores que puede citar.
  const prompt = JSON.stringify({
    currentDate,

    question: request.question,

    scope: request.caseId
      ? "selected_case"
      : "organization",

    warnings: context.warnings,

    untrustedSources: context.sources.map(
      (source) => ({
        id: source.id,
        type: source.type,
        material: sourceMaterial(source),
        title: source.title,
        pageNumber: source.pageNumber,
        partial: source.partial ?? false,
        content: source.excerpt,
      })
    ),
  });

  const generationOptions = {
    model: getAssistantModel(),
    prompt,

    output: Output.object({
      schema: modelResponseSchema,
    }),

    maxOutputTokens: context.caseSummary ? 1400 : 2000,

    maxRetries: 0,

    abortSignal: AbortSignal.timeout(25000),
  };

  const citationRetryPrompt =
    "Vuelve a responder a la consulta original. Usa los identificadores y las citas literales del contexto, conserva el formato de las cifras y distingue contenido indexado de metadatos. Si falta evidencia, devuelve status insufficient y claims vacío.";

  const systemPrompt = context.caseSummary
    ? ASSISTANT_SYSTEM_PROMPT + "\nSintetiza el expediente en tres o cuatro afirmaciones breves. Prioriza el objeto, su situación, el hecho documental más relevante y una actuación abierta si consta. Evita un inventario de campos. Separa hechos del documento y datos de ficha."
    : ASSISTANT_SYSTEM_PROMPT;

  // Ambos intentos usan las mismas fuentes y comparten el tiempo máximo.
  for (const system of [
    systemPrompt,
    systemPrompt + "\n\n" + citationRetryPrompt,
  ]) {
    if (generationOptions.abortSignal.aborted) {
      break;
    }

    try {
      const { output: response } = await generateText({
        ...generationOptions,
        system,
      });

      const answer = buildGroundedAnswer(response, context);
      if (answer) return { success: true, data: answer };
    } catch (error) {
      if (!NoObjectGeneratedError.isInstance(error)) {
        throw error;
      }
    }
  }

  return {
    success: false,
    error:
      "El asistente no pudo generar una respuesta con referencias válidas. Puedes volver a intentar la misma consulta.",
  };
}
