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
  unprocessed: "Sin procesar",
  processing: "Procesando",
  indexed: "Indexado",
  partial: "Procesado parcialmente",
  no_text: "Sin texto extraíble",
  error: "Error de procesamiento",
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