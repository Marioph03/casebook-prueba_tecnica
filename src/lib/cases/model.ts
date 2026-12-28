// Reúne las formas de los datos de expedientes y su presentación. Contiene las transiciones que se
// ofrecen en la interfaz y cuándo necesitan motivo.

// Las pantallas comparten estos estados con la base y los presentan con una etiqueta y un color.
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

// La tabla pide solo los datos que necesita para mostrar y enlazar cada expediente.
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

// La apertura es una fecha sin hora. Formatearla en UTC mantiene el día almacenado.
export function formatCaseDate(value: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

// Las claves son las que se guardan en la base. El selector muestra sus nombres en español.
export const jurisdictionLabels = {
  civil: "Civil",
  labor: "Laboral",
  criminal: "Penal",
  commercial: "Mercantil",
  administrative_litigation: "Contencioso-administrativo",
  administrative: "Administrativo",
  other: "Otros",
} as const;

export type Jurisdiction = keyof typeof jurisdictionLabels;

// La edición añade el identificador y la versión a los campos que se pueden rellenar en el formulario.
export interface CaseFormData {
  id: string;
  version: number;
  client_id: string;
  title: string;
  jurisdiction: Jurisdiction;
  subject: string | null;
  description: string | null;
  phase: string | null;
  opposing_party: string | null;
  court: string | null;
  court_case_number: string | null;
  nig: string | null;
  opened_on: string;
}

export interface CaseClientOption {
  id: string;
  name: string;
}

// La interfaz solo ofrece destinos que corresponden al estado actual. La base vuelve a comprobar la
// regla al guardar.
export const caseTransitions: Record<CaseStatus, CaseStatus[]> = {
  open: ["in_progress", "on_hold", "closed"],
  in_progress: ["on_hold", "closed"],
  on_hold: ["in_progress", "closed"],
  closed: ["in_progress"],
};

export interface CaseDetail extends CaseFormData {
  reference: string;
  status: CaseStatus;
  assigned_to: string | null;
  closed_on: string | null;
  archived_at: string | null;
  transition_reason: string | null;
  created_at: string;
  updated_at: string;
}

// Cerrar o reabrir un expediente deja constancia del motivo en su historial.
export function requiresTransitionReason(
  current: CaseStatus,
  next: CaseStatus
): boolean {
  return current === "closed" || next === "closed";
}