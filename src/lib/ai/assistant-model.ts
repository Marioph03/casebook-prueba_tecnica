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
}

// La respuesta del proveedor debe traer texto, una marca de información insuficiente y los
// identificadores de fuentes que afirma utilizar.
export const modelResponseSchema = z.object({
  answer: z.string(),

  insufficientInformation: z.boolean(),

  sourceIds: z.array(z.string()),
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