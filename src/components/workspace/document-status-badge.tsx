// Distingue visualmente el estado de almacenamiento del archivo y el estado de su lectura.

import {
  storageStatusLabels,
  readingStatusLabels,
  type StorageStatus,
  type ReadingStatus,
} from "@/lib/documents/model";

import {
  CheckCircle2,
  Clock3,
  AlertCircle,
  Archive,
  ScanText,
  LoaderCircle,
  CircleMinus,
} from "lucide-react";
import { statusClass } from "./ui";

const storageStyles: Record<StorageStatus, string> = {
  pending: "bg-warning-surface text-warning-foreground",
  stored: "bg-success-surface text-success-foreground",
  error: "bg-danger-surface text-danger-foreground",
};

const storageIcons = {
  pending: Clock3,
  stored: CheckCircle2,
  error: AlertCircle,
};

interface StorageProps {
  status: StorageStatus;
  archived?: boolean;
}

// El archivo puede seguir almacenado después de archivar su ficha. Esta etiqueta prioriza
// la situación de la ficha para que no parezca activa en el listado.
export function DocumentStatusBadge({
  status,
  archived = false,
}: StorageProps) {
  const Icon = archived
    ? Archive
    : storageIcons[status];

  return (
    <span
      className={
        statusClass +
        " " +
        (archived
          ? "bg-app-muted text-app-subtle"
          : storageStyles[status])
      }
    >
      <Icon size={13} />

      {archived
        ? "Archivado"
        : storageStatusLabels[status]}
    </span>
  );
}

const readingStyles: Record<ReadingStatus, string> = {
  unprocessed: "bg-app-muted text-app-subtle",
  processing: "bg-info-surface text-info-foreground",
  indexed: "bg-success-surface text-success-foreground",
  partial: "bg-warning-surface text-warning-foreground",
  no_text: "bg-app-muted text-app-subtle",
  error: "bg-danger-surface text-danger-foreground",
};

const readingIcons = {
  unprocessed: CircleMinus,
  processing: LoaderCircle,
  indexed: ScanText,
  partial: AlertCircle,
  no_text: CircleMinus,
  error: AlertCircle,
};

// Este estado describe el texto que puede usar el asistente. Un archivo puede abrirse aunque
// su lectura siga pendiente o solo se haya completado en parte.
export function ReadingStatusBadge({
  status,
}: {
  status: ReadingStatus;
}) {
  const Icon = readingIcons[status];

  return (
    <span
      className={
        statusClass + " " + readingStyles[status]
      }
    >
      <Icon
        size={13}
        className={
          status === "processing"
            ? "animate-spin"
            : undefined
        }
      />

      {readingStatusLabels[status]}
    </span>
  );
}
