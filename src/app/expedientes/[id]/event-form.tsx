"use client";

import { useActionState, useState } from "react";

import {
  Plus,
  X,
  LoaderCircle,
  Save,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  createCaseEvent,
  type EventActionState,
} from "../event-actions";

import {
  manualEventLabels,
} from "@/lib/cases/events";

import {
  inputClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  caseId: string;
}

const initialState: EventActionState = {
  error: null,
  success: null,
};

export function EventForm({ caseId }: Props) {
  const [expanded, setExpanded] = useState(false);

  const [state, action, pending] = useActionState(
    createCaseEvent,
    initialState
  );

  const labelClass =
    "mb-1.5 block text-sm font-medium text-[#23372e]";

  return (
    <div>
      {state.success && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          <CheckCircle2 size={17} />
          {state.success}
        </div>
      )}

      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={primaryClass}
        >
          <Plus size={17} />
          Nueva actuación
        </button>
      ) : (
        <div className="rounded-xl border border-[#e0e6df] bg-[#f7f8f5] p-5">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">
              Registrar actuación
            </h3>

            <button
              type="button"
              disabled={pending}
              onClick={() => setExpanded(false)}
              aria-label="Cerrar formulario"
              className="rounded-lg p-2 text-[#63756b] hover:bg-neutral-200"
            >
              <X size={18} />
            </button>
          </div>

          {state.error && (
            <div
              role="alert"
              className="mb-4 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle size={17} className="shrink-0" />
              {state.error}
            </div>
          )}

          <form
            key={state.eventId ?? "new"}
            action={action}
            className="space-y-4"
          >
            <input
              type="hidden"
              name="case_id"
              value={caseId}
            />

            <div>
              <label
                htmlFor="event_type"
                className={labelClass}
              >
                Tipo de actuación *
              </label>

              <select
                id="event_type"
                name="event_type"
                defaultValue="manual.note"
                required
                className={inputClass}
              >
                {Object.entries(manualEventLabels).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="event_title"
                className={labelClass}
              >
                Título *
              </label>

              <input
                id="event_title"
                name="title"
                required
                maxLength={160}
                placeholder="Ej. Reunión inicial con el cliente"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="event_description"
                className={labelClass}
              >
                Descripción
              </label>

              <textarea
                id="event_description"
                name="description"
                rows={5}
                maxLength={4000}
                placeholder="Describe lo ocurrido, los acuerdos alcanzados o las próximas acciones..."
                className={
                  inputClass + " h-auto resize-y py-3"
                }
              />

              <p className="mt-1 text-xs text-[#63756b]">
                Máximo 4.000 caracteres.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => setExpanded(false)}
                className={secondaryClass}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={pending}
                className={primaryClass}
              >
                {pending ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={17} />
                )}

                {pending
                  ? "Registrando..."
                  : "Registrar actuación"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}