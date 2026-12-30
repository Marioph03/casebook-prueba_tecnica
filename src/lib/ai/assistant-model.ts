// Define qué recibe el asistente y qué devuelve al chat. Las fuentes y la salida estructurada usan un
// contrato común en servidor y navegador.

import { z } from "zod";

export const assistantRequestSchema = z.object({
  question: z.string()
    .trim()
    .min(3)
    .max(1000),

  caseId: z.string()
    .uuid()
    .nullable()
    .default(null),
});

export type AssistantRequest = z.infer<
  typeof assistantRequestSchema
>;

export type SourceType =
  | "document"
  | "case"
  | "task";

export interface AssistantSource {
  id: string;
  type: SourceType;
  title: string;
  href: string;
  pageNumber: number | null;
  excerpt: string;
  partial?: boolean;
  metadataOnly?: boolean;
}

export interface RetrievedContext {
  sources: AssistantSource[];
  warnings: string[];
}

export interface AssistantAnswer {
  answer: string;
  insufficientInformation: boolean;
  sources: AssistantSource[];
  warnings: string[];
  mode?: "records";
}

// Cada afirmación trae el fragmento exacto que el servidor puede cotejar con el contexto recuperado.
export const modelResponseSchema = z.strictObject({
  status: z.enum(["supported", "insufficient", "conflicting"]),
  claims: z.array(z.strictObject({
    statement: z.string().trim().min(1).max(420),
    scope: z.enum(["document_content", "record"]),
    evidence: z.array(z.strictObject({
      sourceId: z.string().regex(/^S[1-9]\d*$/),
      quote: z.string().trim().min(3).max(320),
    })).min(1).max(4),
  })).max(6),
});

export type AssistantResult =
  | {
      success: true;
      data: AssistantAnswer;
    }
  | {
      success: false;
      error: string;
    };
