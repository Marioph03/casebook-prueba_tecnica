export type CaseStatus =
  | "open"
  | "in_progress"
  | "on_hold"
  | "closed";

export const caseStatusLabels: Record<CaseStatus, string> = {
  open: "Abierto",
  in_progress: "En curso",
  on_hold: "En espera",
  closed: "Cerrado",
};

export const caseStatusColors: Record<CaseStatus, string> = {
  open: "bg-blue-50 text-blue-700",
  in_progress: "bg-emerald-50 text-emerald-700",
  on_hold: "bg-amber-50 text-amber-700",
  closed: "bg-neutral-100 text-neutral-700",
};

export interface CaseListRow {
  id: string;
  reference: string;
  title: string;
  jurisdiction: string;
  status: CaseStatus;
  opened_on: string;
  archived_at: string | null;
  client_id: string;
}

export function formatCaseDate(value: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}