// Define categorías y estados de documentos, junto con los límites de carga y las funciones que
// formatean tamaños, fechas y nombres de descarga.

export const documentCategoryLabels = {
  contract: "Contrato",
  communication: "Comunicación",
  identification: "Identificación",
  ruling: "Resolución judicial",
  pleading: "Escrito jurídico",
  evidence: "Prueba documental",
  other: "Otros",
} as const;

export type DocumentCategory =
  keyof typeof documentCategoryLabels;

export type StorageStatus =
  | "pending"
  | "stored"
  | "error";

export type ReadingStatus =
  | "unprocessed"
  | "processing"
  | "indexed"
  | "partial"
  | "no_text"
  | "error";

export const storageStatusLabels: Record<StorageStatus, string> = {
  pending: "Pendiente",
  stored: "Disponible",
  error: "Error de subida",
};

export const readingStatusLabels: Record<ReadingStatus, string> = {
  unprocessed: "Pendiente de lectura",
  processing: "Leyendo documento",
  indexed: "Disponible para IA",
  partial: "Lectura parcial",
  no_text: "Sin texto legible",
  error: "No se pudo leer",
};

export interface DocumentListRow {
  id: string;
  client_id: string;
  case_id: string | null;
  display_name: string;
  category: DocumentCategory;
  mime_type: "application/pdf" | "text/plain";
  size_bytes: number;
  storage_status: StorageStatus;
  reading_status: ReadingStatus;
  document_date: string | null;
  archived_at: string | null;
  created_at: string;
}

export const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "text/plain",
] as const;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDocumentDate(value: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeZone: "Europe/Madrid",
  }).format(new Date(value));
}

export interface DocumentDetail extends DocumentListRow {
  org_id: string;
  description: string | null;
  sha256: string | null;
  storage_key: string;
  pages_processed: number;
  pages_total: number | null;
  reading_error: string | null;
  created_by: string;
  updated_at: string;
  version: number;
}

export interface DocumentMetadata {
  display_name: string;
  category: DocumentCategory;
  description: string;
  document_date: string | null;
}

// Sustituye caracteres problemáticos del nombre y añade la extensión que corresponde al tipo
// almacenado.
export function getDocumentFilename(
  name: string,
  mimeType: string
): string {
  const extension =
    mimeType === "application/pdf" ? ".pdf" : ".txt";

  const safeName = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .trim();

  return safeName.toLowerCase().endsWith(extension)
    ? safeName
    : safeName + extension;
}