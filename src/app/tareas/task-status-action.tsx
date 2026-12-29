// Permite cambiar el estado de una tarea desde el listado. Presenta confirmación y errores sin abrir el
// formulario completo de edición.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  LoaderCircle,
  Check,
} from "lucide-react";

import { changeTaskStatus } from "./actions";

import {
  taskTransitions,
  taskStatusLabels,
  type TaskStatus,
} from "@/lib/tasks/model";

interface Props {
  id: string;
  status: TaskStatus;
  version: number;
}

export function TaskStatusAction({
  id,
  status,
  version,
}: Props) {
  const router = useRouter();

  const [nextStatus, setNextStatus] = useState("");

  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // Cancelar pide confirmación. Al guardar se envía la versión visible para que el servidor detecte
  // si otra persona cambió la tarea entretanto.
  async function execute() {
    if (!nextStatus || busy) return;

    if (
      nextStatus === "cancelled" &&
      !window.confirm("¿Quieres cancelar esta tarea?")
    ) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result = await changeTaskStatus({
        id,
        version,
        status: nextStatus,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setNextStatus("");
      router.refresh();
    } catch {
      setError("No se pudo actualizar la tarea.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <select
          aria-label="Nuevo estado de la tarea"
          value={nextStatus}
          disabled={busy}
          onChange={(event) => {
            setNextStatus(event.target.value);
            setError(null);
          }}
          className="h-9 max-w-36 rounded-lg border border-app-border bg-app-surface px-2 text-xs"
        >
          <option value="">Cambiar estado</option>

          {taskTransitions[status].map((value) => (
            <option key={value} value={value}>
              {value === "pending" &&
              (status === "completed" || status === "cancelled")
                ? "Reabrir"
                : taskStatusLabels[value]}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={!nextStatus || busy}
          onClick={execute}
          aria-label="Confirmar cambio de estado"
          className="grid size-9 place-items-center rounded-lg border border-app-border text-app-accent hover:bg-success-surface disabled:opacity-40"
        >
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <Check size={17} />
          )}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 max-w-48 text-xs text-danger-foreground">
          {error}
        </p>
      )}
    </div>
  );
}