// Conecta el servidor con el proveedor de IA configurado. La credencial se lee en el servidor y la
// bandera de configuración decide si se ofrece el asistente.

import "server-only";

import { createGroq } from "@ai-sdk/groq";

// La bandera conserva su nombre histórico para que el cambio de marca no afecte a los entornos
// que ya tienen configurado el asistente.
export function isAssistantEnabled(): boolean {
  return (
    process.env.LEXDESK_AI_ENABLED === "true" &&
    Boolean(process.env.GROQ_API_KEY)
  );
}

export function getAssistantModel() {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED");
  }

  const groq = createGroq({
    apiKey,
  });

  return groq(
    process.env.GROQ_MODEL ??
      "openai/gpt-oss-20b"
  );
}