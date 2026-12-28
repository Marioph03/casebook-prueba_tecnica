// Comparte la edición y la creación de actuaciones. Después de guardar, vuelve al listado, al
// expediente o al mes de la agenda según el origen de la navegación.

"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Save,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { saveTask } from "./actions";

import {
  taskPriorityLabels,
  taskTypeLabels,
  type TaskCaseOption,
  type TaskDetail,
} from "@/lib/tasks/model";

import {
  panelClass,
  inputClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  cases: TaskCaseOption[];
  initial?: TaskDetail;
  selectedCaseId?: string;
  selectedDate?: string;
}

export function TaskForm({
  cases,
  initial,
  selectedCaseId,
  selectedDate,
}: Props) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [dueDate, setDueDate] = useState(
    initial?.due_date ?? selectedDate ?? ""
  );

  const labelClass =
    "mb-2 block text-sm font-medium text-app-foreground";

  // Después de guardar, recupera el contexto de la agenda o del expediente para volver a la pantalla de
  // origen.
  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) return;

    const form = new FormData(event.currentTarget);

    setBusy(true);
    setError(null);

    try {
      const result = await saveTask(
        {
          case_id: String(form.get("case_id") || ""),
          title: String(form.get("title") || ""),
          description: String(form.get("description") || ""),
          priority: String(form.get("priority")),
          type: String(form.get("type")),
          due_date: String(form.get("due_date") || "") || null,
          due_time: String(form.get("due_time") || "") || null,
        },
        initial?.id,
        initial?.version
      );

      if (!result.success) {
        setError(result.error);
        return;
      }

      const savedDate = String(form.get("due_date") || "");

      if (selectedDate && savedDate) {
        router.push(`/agenda?month=${savedDate.slice(0, 7)}`);
      } else if (selectedCaseId && !initial) {
        router.push(`/expedientes/${selectedCaseId}#tareas`);
      } else {
        router.push("/tareas");
      }

      router.refresh();
    } catch {
      setError("No se pudo guardar la tarea.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl space-y-6"
    >
      <section className={panelClass + " p-6"}>
        <h2 className="mb-6 text-lg font-semibold">
          Información general
        </h2>

        <fieldset disabled={busy} className="space-y-5">
          <div>
            <label htmlFor="case_id" className={labelClass}>
              Expediente *
            </label>

            {initial ? (
              <>
                <input
                  type="hidden"
                  name="case_id"
                  value={initial.case_id}
                />

                <input
                  id="case_id"
                  readOnly
                  value={
                    cases.find(
                      (item) => item.id === initial.case_id
                    )?.reference ?? "Expediente asociado"
                  }
                  className={inputClass + " bg-app-muted"}
                />
              </>
            ) : (
              <select
                id="case_id"
                name="case_id"
                required
                defaultValue={selectedCaseId ?? ""}
                className={inputClass}
              >
                <option value="">
                  Selecciona un expediente
                </option>

                {cases.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.reference} — {item.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="title" className={labelClass}>
              Título *
            </label>

            <input
              id="title"
              name="title"
              required
              maxLength={160}
              defaultValue={initial?.title ?? ""}
              placeholder="Ej. Preparar escrito de demanda"
              className={inputClass}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="type" className={labelClass}>
                Tipo *
              </label>

              <select
                id="type"
                name="type"
                defaultValue={initial?.type ?? "task"}
                className={inputClass}
              >
                {Object.entries(taskTypeLabels).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label htmlFor="priority" className={labelClass}>
                Prioridad *
              </label>

              <select
                id="priority"
                name="priority"
                defaultValue={initial?.priority ?? "medium"}
                className={inputClass}
              >
                {Object.entries(taskPriorityLabels).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className={labelClass}>
              Descripción
            </label>

            <textarea
              id="description"
              name="description"
              rows={5}
              maxLength={2000}
              defaultValue={initial?.description ?? ""}
              placeholder="Información adicional sobre la tarea..."
              className={inputClass + " h-auto resize-y py-3"}
            />
          </div>
        </fieldset>
      </section>

      <section className={panelClass + " p-6"}>
        <h2 className="mb-6 text-lg font-semibold">
          Fecha y hora
        </h2>

        <fieldset
          disabled={busy}
          className="grid gap-5 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="due_date" className={labelClass}>
              Fecha de vencimiento (opcional)
            </label>

            <input
              id="due_date"
              name="due_date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="due_time" className={labelClass}>
              Hora (opcional)
            </label>

            <input
              key={dueDate ? "enabled" : "disabled"}
              id="due_time"
              name="due_time"
              type="time"
              disabled={!dueDate}
              aria-describedby="task-schedule-help"
              defaultValue={
                dueDate
                  ? initial?.due_time?.slice(0, 5) ?? ""
                  : ""
              }
              className={inputClass}
            />
          </div>
        </fieldset>

        <p id="task-schedule-help" className="mt-4 text-xs text-app-subtle">
          Selecciona una fecha para añadir una hora. Zona horaria de Madrid.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg bg-danger-surface p-4 text-sm text-danger-foreground"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href={
            selectedDate
              ? `/agenda?month=${selectedDate.slice(0, 7)}`
              : selectedCaseId && !initial
                ? `/expedientes/${selectedCaseId}#tareas`
                : "/tareas"
          }
          className={secondaryClass}
        >
          Cancelar
        </Link>

        <button
          type="submit"
          disabled={busy}
          className={primaryClass}
        >
          {busy ? (
            <LoaderCircle size={18} className="animate-spin" />
          ) : (
            <Save size={18} />
          )}

          {busy
            ? "Guardando..."
            : initial
              ? "Guardar cambios"
              : "Crear tarea"}
        </button>
      </div>
    </form>
  );
}
