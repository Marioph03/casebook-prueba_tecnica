// Traduce el estado del expediente a una etiqueta visible. Si está archivado, esa marca tiene prioridad
// visual.

import {
  caseStatusLabels,
  caseStatusColors,
  type CaseStatus,
} from "@/lib/cases/model";

interface Props {
  status: CaseStatus;
  archived?: boolean;
}

// El distintivo prioriza la marca de archivo. En las demás filas muestra el color y la etiqueta del estado.
export function CaseStatusBadge({
  status,
  archived = false,
}: Props) {
  return (
    <span
      className={
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium " +
        (archived
          ? "bg-app-muted text-app-subtle"
          : caseStatusColors[status])
      }
    >
      {archived ? "Archivado" : caseStatusLabels[status]}
    </span>
  );
}