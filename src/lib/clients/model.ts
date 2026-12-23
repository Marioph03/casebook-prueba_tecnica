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

export type ClientListRow = Pick<Client, "id" | "type" | "name" | "email" | "phone" | "status" | "archived_at" | "updated_at"> & {
  case_count: number;
};

export function shortDate(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium", timeZone: "Europe/Madrid",
  }).format(new Date(value));
}
