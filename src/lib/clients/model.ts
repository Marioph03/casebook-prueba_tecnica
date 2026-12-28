// Reúne los datos de las fichas y los listados de clientes, sus etiquetas en español y el formato de
// fecha que comparten.

// Estos valores coinciden con la base. Las etiquetas permiten mostrarlos en español en las pantallas.
export type ClientType = "individual" | "company";
export type ClientStatus = "prospect" | "active" | "inactive";

export const clientTypeLabels: Record<ClientType, string> = {
  individual: "Persona física", company: "Persona jurídica",
};
export const clientStatusLabels: Record<ClientStatus, string> = {
  prospect: "Potencial", active: "Activo", inactive: "Inactivo",
};
export const caseStatusLabels: Record<string, string> = {
  open: "Abierto", in_progress: "En curso", on_hold: "En espera", closed: "Cerrado",
};

// La ficha completa incluye los datos opcionales y la versión que protege contra ediciones concurrentes.
export type Client = {
  id: string;
  type: ClientType;
  name: string;
  tax_id: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  status: ClientStatus;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
};

// La búsqueda devuelve una ficha resumida y el número de expedientes de cada cliente.
export type ClientListRow = Pick<Client, "id" | "type" | "name" | "email" | "phone" | "status" | "archived_at" | "updated_at"> & {
  case_count: number;
};

// Las fechas de actividad se muestran con el calendario local del despacho.
export function shortDate(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium", timeZone: "Europe/Madrid",
  }).format(new Date(value));
}
