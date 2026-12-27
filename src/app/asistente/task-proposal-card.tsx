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
      value: proposal.caseReference,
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
        proposal.due_time ?? "Sin hora",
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
      value: "LexDesk AI",
    },
  ];

  return (
    <article className="overflow-hidden rounded-2xl border border-[#dce4da] bg-white">
      <header className="flex items-center gap-3 border-b border-[#dce4da] p-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#20563e]">
          <ClipboardList size={23} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            Propuesta de actuación
          </h3>

          <p className="mt-1 text-xs text-[#63756b]">
            Generada por LexDesk AI
          </p>
        </div>

        <span
          className={
            "rounded-full px-3 py-1 text-xs font-medium " +
            (
              status === "confirmed"
                ? "bg-emerald-50 text-emerald-700"
                : status === "discarded"
                  ? "bg-neutral-100 text-neutral-600"
                  : "bg-amber-50 text-amber-700"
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
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#63756b]">
              {proposal.description}
            </p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-4">
          {fields.map((field) => (
            <div key={field.label}>
              <dt className="text-xs text-[#63756b]">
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
            className="rounded-lg bg-red-50 p-3 text-xs text-red-700"
          >
            {error}
          </p>
        )}

        {status === "pending" && (
          <>
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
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
          <div className="space-y-3 rounded-lg bg-emerald-50 p-4 text-emerald-800">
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
          <p className="rounded-lg bg-neutral-100 p-3 text-sm text-neutral-600">
            Propuesta descartada.
            No se ha creado ninguna actuación.
          </p>
        )}
      </div>
    </article>
  );
}
