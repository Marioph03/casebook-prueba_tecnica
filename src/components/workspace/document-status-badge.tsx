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

const baseClass =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium";

const storageStyles: Record<StorageStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  stored: "bg-emerald-50 text-emerald-700",
  error: "bg-red-50 text-red-700",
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
        baseClass +
        " " +
        (archived
          ? "bg-neutral-100 text-neutral-600"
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
  unprocessed: "bg-slate-100 text-slate-600",
  processing: "bg-blue-50 text-blue-700",
  indexed: "bg-emerald-50 text-emerald-700",
  partial: "bg-amber-50 text-amber-700",
  no_text: "bg-neutral-100 text-neutral-600",
  error: "bg-red-50 text-red-700",
};

const readingIcons = {
  unprocessed: CircleMinus,
  processing: LoaderCircle,
  indexed: ScanText,
  partial: AlertCircle,
  no_text: CircleMinus,
  error: AlertCircle,
};

export function ReadingStatusBadge({
  status,
}: {
  status: ReadingStatus;
}) {
  const Icon = readingIcons[status];

  return (
    <span
      className={
        baseClass + " " + readingStyles[status]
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