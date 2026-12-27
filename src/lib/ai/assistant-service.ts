import "server-only";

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

export async function generateAssistantAnswer(
  request: AssistantRequest
): Promise<AssistantResult> {
  if (!isAssistantEnabled()) {
    throw new Error("AI_DISABLED");
  }

  const context =
    await retrieveAssistantContext(request);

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

  const currentDate =
    new Intl.DateTimeFormat("es-ES", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Europe/Madrid",
    }).format(new Date());

  const prompt = JSON.stringify({
    currentDate,

    question: request.question,

    scope: request.caseId
      ? "selected_case"
      : "organization",

    warnings: context.warnings,

    sources: context.sources.map(
      (source) => ({
        id: source.id,
        type: source.type,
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

    maxOutputTokens: 2000,

    maxRetries: 0,

    abortSignal: AbortSignal.timeout(25000),
  };

  const validIds = new Set(
    context.sources.map(
      (source) => source.id
    )
  );

  const citationRetryPrompt =
    "Vuelve a responder a la consulta original. Devuelve una respuesta no vacía y usa en sourceIds solo los identificadores exactos de las fuentes que respaldan la respuesta. Si las fuentes no contienen el dato solicitado, indica qué dato falta y marca insufficientInformation como true.";

  // Ambos intentos usan las mismas fuentes y comparten el tiempo máximo.
  for (const system of [
    ASSISTANT_SYSTEM_PROMPT,
    ASSISTANT_SYSTEM_PROMPT + "\n\n" + citationRetryPrompt,
  ]) {
    if (generationOptions.abortSignal.aborted) {
      break;
    }

    try {
      const { output: response } = await generateText({
        ...generationOptions,
        system,
      });

      const answer = response.answer.trim();
      const citedIds = new Set(response.sourceIds);

      // La interfaz muestra las fuentes aunque el modelo las indique solo en sourceIds.
      for (const [, id] of answer.matchAll(/\[(S\d+)\]/g)) {
        citedIds.add(id);
      }

      if (
        !answer ||
        (!response.insufficientInformation && !citedIds.size) ||
        [...citedIds].some((id) => !validIds.has(id))
      ) {
        continue;
      }

      return {
        success: true,
        data: {
          answer,
          insufficientInformation: response.insufficientInformation,
          sources: context.sources.filter((source) => citedIds.has(source.id)),
          warnings: context.warnings,
        },
      };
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
