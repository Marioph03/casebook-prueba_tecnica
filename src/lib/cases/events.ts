// Define tipos, etiquetas y presentación de fechas para las actuaciones de un expediente. Distingue
// eventos automáticos, manuales y confirmados mediante IA.

import { ASSISTANT_NAME } from "../brand";

export const manualEventLabels = {
  "manual.note": "Nota jurídica",
  "manual.call": "Llamada telefónica",
  "manual.meeting": "Reunión",
  "manual.email": "Correo electrónico",
  "manual.hearing": "Vista judicial",
  "manual.communication": "Comunicación",
  "manual.other": "Otra actuación",
} as const;

export type ManualEventType =
  keyof typeof manualEventLabels;

export type EventSource =
  | "system"
  | "human"
  | "ai_confirmed";

export interface CaseEvent {
  id: string;
  actor_id: string | null;
  event_type: string;
  title: string;
  description: string | null;
  source: EventSource;
  occurred_at: string;
}

export const eventLabels: Record<string, string> = {
  ...manualEventLabels,

  "cases.created": "Creación",
  "cases.updated": "Modificación",
  "cases.status_changed": "Cambio de estado",
  "cases.archived": "Archivado",
  "cases.restored": "Restauración",

  "tasks.created": "Creación de tarea",
  "tasks.updated": "Modificación de tarea",
  "tasks.status_changed": "Cambio de estado de tarea",
  "ai.task_confirmed": "Actuación confirmada mediante IA",

  "documents.storage_status_changed":
    "Documento incorporado",
};

export const eventSourceLabels: Record<EventSource, string> = {
  system: "Automático",
  human: "Manual",
  ai_confirmed: "IA confirmada",
};

export function caseEventDisplayTitle(event: Pick<CaseEvent, "event_type" | "title">) {
  // El título de este evento lo genera SQL. La interfaz muestra la marca actual sin alterar el historial.
  return event.event_type === "ai.task_confirmed" ? "Actuación propuesta por " + ASSISTANT_NAME : event.title;
}

export function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  }).format(new Date(value));
}
