// Presenta las transiciones de estado y las acciones de archivo disponibles para un expediente.
// Solicita un motivo cuando la transición lo requiere.

"use client";

import { useActionState, useState } from "react";

import {
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  updateCaseLifecycle,
  type LifecycleState,
} from "../lifecycle-actions";

import {
  caseTransitions,
  caseStatusLabels,
  requiresTransitionReason,
  type CaseStatus,
} from "@/lib/cases/model";

import {
  inputClass,
  panelClass,
  destructiveClass,
  errorClass,
  primaryClass,
  secondaryClass,
  successClass,
} from "@/components/workspace/ui";

interface Props {
  id: string;
  version: number;
  status: CaseStatus;
  archived: boolean;
}

const initialState: LifecycleState = {
  error: null,
  success: null,
};

export function CaseLifecycle({
  id,
  version,
  status,
  archived,
}: Props) {
  const [state, action, pending] = useActionState(
    updateCaseLifecycle,
    initialState
  );

  const [nextStatus, setNextStatus] =
    useState<CaseStatus | "">("");

  const [confirmArchive, setConfirmArchive] =
    useState(false);

  const transitions = caseTransitions[status];

  // Una actualización de la ficha puede cambiar los estados permitidos. Si la selección dejó de
  // ser válida, el control vuelve a mostrar la opción inicial.
  const selectedStatus = transitions.includes(
    nextStatus as CaseStatus
  )
    ? nextStatus
    : "";

  // Cerrar o reabrir requiere dejar constancia del motivo. Las demás transiciones usan el formulario
  // sin ese campo adicional.
  const needsReason =
    selectedStatus !== "" &&
    requiresTransitionReason(status, selectedStatus);

  return (
    <section className={panelClass + " p-5"}>
      <div className="mb-5 flex items-center gap-2">
        <ArrowRightLeft
          size={19}
          className="text-app-accent"
        />

        <h2 className="font-semibold">
          Gestión del expediente
        </h2>
      </div>

      {state.error && (
        <div
          role="alert"
          className={errorClass + " mb-4 flex gap-2"}
        >
          <AlertCircle size={17} className="shrink-0" />
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className={successClass + " mb-4 flex gap-2"}
        >
          <CheckCircle2 size={17} className="shrink-0" />
          {state.success}
        </div>
      )}

      {archived ? (
        <form action={action} className="space-y-4">
          <input type="hidden" name="id" value={id} />

          <input
            type="hidden"
            name="version"
            value={version}
          />

          <input
            type="hidden"
            name="operation"
            value="restore"
          />

          <p className="text-sm text-app-subtle">
            Este expediente está archivado.
            Puedes restaurarlo para recuperar su acceso
            desde el listado principal.
          </p>

          <button
            type="submit"
            disabled={pending}
            className={secondaryClass + " w-full"}
          >
            {pending ? (
              <LoaderCircle
                size={17}
                className="animate-spin"
              />
            ) : (
              <ArchiveRestore size={17} />
            )}

            Restaurar expediente
          </button>
        </form>
      ) : (
        <>
          <form action={action} className="space-y-4">
            <input type="hidden" name="id" value={id} />

            <input
              type="hidden"
              name="version"
              value={version}
            />

            <input
              type="hidden"
              name="operation"
              value="transition"
            />

            <div>
              <label
                htmlFor="next-status"
                className="mb-1.5 block text-sm font-medium"
              >
                Cambiar estado
              </label>

              <select
                id="next-status"
                name="status"
                value={selectedStatus}
                onChange={(event) =>
                  setNextStatus(
                    event.target.value as CaseStatus | ""
                  )
                }
                required
                disabled={pending}
                className={inputClass}
              >
                <option value="" disabled>
                  Selecciona un estado
                </option>

                {transitions.map((next) => (
                  <option key={next} value={next}>
                    {status === "closed"
                      ? "Reabrir expediente"
                      : caseStatusLabels[next]}
                  </option>
                ))}
              </select>
            </div>

            {needsReason && (
              <div>
                <label
                  htmlFor="transition-reason"
                  className="mb-1.5 block text-sm font-medium"
                >
                  Motivo de la operación *
                </label>

                <textarea
                  key={selectedStatus}
                  id="transition-reason"
                  name="reason"
                  required
                  maxLength={500}
                  rows={4}
                  placeholder="Indica el motivo..."
                  className={
                    inputClass + " h-auto resize-y py-3"
                  }
                />

                <p className="mt-1 text-xs text-app-subtle">
                  El motivo quedará registrado en el historial.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={pending || !selectedStatus}
              className={primaryClass + " w-full"}
            >
              {pending && (
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                />
              )}

              {selectedStatus === "closed"
                ? "Cerrar expediente"
                : status === "closed"
                  ? "Reabrir expediente"
                  : "Actualizar estado"}
            </button>
          </form>

          {status === "closed" && (
            <div className="mt-5 border-t border-app-border pt-5">
              {!confirmArchive ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmArchive(true)}
                  className={secondaryClass + " w-full"}
                >
                  <Archive size={17} />
                  Archivar expediente
                </button>
              ) : (
                <form action={action} className="space-y-3">
                  <input
                    type="hidden"
                    name="id"
                    value={id}
                  />

                  <input
                    type="hidden"
                    name="version"
                    value={version}
                  />

                  <input
                    type="hidden"
                    name="operation"
                    value="archive"
                  />

                  <p className="text-sm text-app-subtle">
                    El expediente desaparecerá del listado
                    principal, pero conservará todos sus datos.
                  </p>

                  <button
                    type="submit"
                    disabled={pending}
                    className={destructiveClass + " w-full"}
                  >
                    Confirmar archivado
                  </button>

                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirmArchive(false)}
                    className={secondaryClass + " w-full"}
                  >
                    Cancelar
                  </button>
                </form>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
