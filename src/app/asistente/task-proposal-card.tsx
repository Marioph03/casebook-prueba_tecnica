// Muestra los datos de una actuación propuesta y permite confirmarla o descartarla. La tarjeta conserva
// el resultado para que el usuario vea qué ocurrió.

"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ClipboardList,
  Check,
  X,
  LoaderCircle,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";

import {
  type TaskProposal,
} from "@/lib/ai/task-proposal-model";

import {
  taskPriorityLabels,
  taskTypeLabels,
  formatTaskDate,
} from "@/lib/tasks/model";

import {
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  confirmTaskProposal,
  discardTaskProposal,
} from "@/lib/ai/proposal-actions";

interface Props {
  proposal: TaskProposal;
  onResolved: () => void;
}

export function TaskProposalCard({
  proposal,
  onResolved,
}: Props) {
  const [status, setStatus] =
    useState<
      "pending" |
      "confirmed" |
      "discarded"
    >("pending");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // La tarea solo se crea cuando el servidor confirma la propuesta y devuelve un resultado válido.
  async function confirm() {
    if (busy || status !== "pending") {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result =
        await confirmTaskProposal(
          proposal.id
        );

      if (!result.success) {
        setError(result.error);
        return;
      }

      setStatus("confirmed");

      onResolved();
    } catch {
      setError(
        "No se pudo confirmar la actuación."
      );
    } finally {
      setBusy(false);
    }
  }

  // Descartar resuelve la propuesta pendiente y devuelve el control al chat.
  async function discard() {
    if (busy || status !== "pending") {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result =
        await discardTaskProposal(
          proposal.id
        );

      if (!result.success) {
        setError(
          "No se pudo descartar la propuesta."
        );

        return;
      }

      setStatus("discarded");

      onResolved();
    } catch {
      setError(
        "No se pudo descartar la propuesta."
      );
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    {
      label: "Expediente",
      value: (
        <Link href={"/expedientes/" + proposal.caseId} className="text-app-accent hover:underline">
          {proposal.caseReference}
        </Link>
      ),
    },
    {
      label: "Tipo",
      value: taskTypeLabels[proposal.type],
    },
    {
      label: "Prioridad",
      value:
        taskPriorityLabels[proposal.priority],
    },
    {
      label: "Fecha",
      value: proposal.due_date
        ? formatTaskDate(proposal.due_date)
        : "Sin fecha",
    },
    {
      label: "Hora",
      value:
        proposal.due_time?.slice(0, 5) ?? "Sin hora",
    },
    {
      label: "Responsable",
      value: "Tú",
    },
    {
      label: "Estado inicial",
      value: "Pendiente",
    },
    {
      label: "Origen",
      value: "Casebook AI",
    },
  ];

  return (
    <article className="overflow-hidden rounded-lg border border-app-border bg-app-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-app-border p-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-md bg-success-surface text-app-accent">
          <ClipboardList size={23} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            Propuesta de actuación
          </h3>


        </div>

        <span
          className={
            "rounded-full px-3 py-1 text-xs font-medium " +
            (
              status === "confirmed"
                ? "bg-success-surface text-success-foreground"
                : status === "discarded"
                  ? "bg-app-muted text-app-subtle"
                  : "bg-warning-surface text-warning-foreground"
            )
          }
        >
          {status === "confirmed"
            ? "Confirmada"
            : status === "discarded"
              ? "Descartada"
              : "Sin confirmar"}
        </span>
      </header>

      <div className="space-y-5 p-5">
        <div>
          <h4 className="break-words font-semibold">
            {proposal.title}
          </h4>

          {proposal.description && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-app-subtle">
              {proposal.description}
            </p>
          )}
        </div>

        <dl className="grid gap-4 border-y border-app-border py-4 min-[400px]:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label}>
              <dt className="text-xs text-app-subtle">
                {field.label}
              </dt>

              <dd className="mt-1 break-words text-sm font-medium">
                {field.value}
              </dd>
            </div>
          ))}
        </dl>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-surface p-3 text-xs text-danger-foreground"
          >
            {error}
          </p>
        )}

        {status === "pending" && (
          <>
            <div className="flex items-start gap-2 rounded-lg bg-warning-surface p-3 text-xs leading-5 text-warning-foreground">
              <AlertTriangle
                size={17}
                className="shrink-0"
              />

              Revisa los datos. La propuesta
              caduca a los 15 minutos y no
              creará ninguna actuación hasta
              que la confirmes.
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={discard}
                disabled={busy}
                className={secondaryClass}
              >
                <X size={17} />

                Descartar
              </button>

              <button
                type="button"
                onClick={confirm}
                disabled={busy}
                className={primaryClass}
              >
                {busy ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Check size={17} />
                )}

                Confirmar creación
              </button>
            </div>
          </>
        )}

        {status === "confirmed" && (
          <div className="space-y-3 rounded-lg bg-success-surface p-4 text-success-foreground">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Check size={18} />

              Actuación creada correctamente.
            </p>

            <Link
              href={`/expedientes/${proposal.caseId}#tareas`}
              className="inline-flex items-center gap-2 text-xs font-medium hover:underline"
            >
              Consultar actuaciones del expediente

              <ArrowUpRight size={14} />
            </Link>
          </div>
        )}

        {status === "discarded" && (
          <p className="rounded-lg bg-app-muted p-3 text-sm text-app-subtle">
            Propuesta descartada.
            No se ha creado ninguna actuación.
          </p>
        )}
      </div>
    </article>
  );
}
