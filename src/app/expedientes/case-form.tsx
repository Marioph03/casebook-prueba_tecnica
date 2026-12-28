// Comparte los campos de creación y edición del expediente. Las opciones de cliente y los valores
// iniciales llegan validados desde el servidor.

"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Save, LoaderCircle } from "lucide-react";

import {
  saveCase,
  type CaseActionState,
} from "./actions";

import {
  jurisdictionLabels,
  type CaseFormData,
  type CaseClientOption,
} from "@/lib/cases/model";

import {
  inputClass,
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  clients: CaseClientOption[];
  initial?: CaseFormData;
  today: string;
}

const initialState: CaseActionState = {
  error: null,
};

// El mismo formulario registra un asunto nuevo o edita uno existente cuando recibe los datos iniciales.
export function CaseForm({
  clients,
  initial,
  today,
}: Props) {
  const [state, action, pending] = useActionState(
    saveCase,
    initialState
  );

  const labelClass =
    "mb-1.5 block text-sm font-medium text-app-foreground";

  const sectionClass =
    "mb-5 text-lg font-semibold text-app-foreground";

  // Cada campo muestra el primer mensaje de validación que ha devuelto el servidor.
  function fieldError(name: string) {
    const message = state.fields?.[name]?.[0];

    return message ? (
      <p id={name + "-error"} className="mt-1 text-xs text-danger-foreground">
        {message}
      </p>
    ) : null;
  }

  function fieldAccessibility(name: string) {
    const invalid = Boolean(state.fields?.[name]?.[0]);

    return {
      "aria-invalid": invalid,
      "aria-describedby": invalid ? name + "-error" : undefined,
    };
  }

  // La información procesal comparte una estructura de campo. Cada entrada aporta su nombre, etiqueta y longitud máxima.
  const fields = [
    {
      name: "subject",
      label: "Materia",
      placeholder: "Ej. Reclamación de cantidad",
      maxLength: 120,
    },
    {
      name: "phase",
      label: "Fase procesal",
      placeholder: "Ej. Preparación de demanda",
      maxLength: 120,
    },
    {
      name: "opposing_party",
      label: "Parte contraria",
      placeholder: "Nombre de la parte contraria",
      maxLength: 150,
    },
    {
      name: "court",
      label: "Juzgado u organismo",
      placeholder: "Ej. Juzgado de Primera Instancia",
      maxLength: 150,
    },
    {
      name: "court_case_number",
      label: "Número de procedimiento",
      placeholder: "Ej. 123/2026",
      maxLength: 80,
    },
    {
      name: "nig",
      label: "NIG",
      placeholder: "Número de identificación general",
      maxLength: 80,
    },
  ] as const;

  return (
    <form action={action} className="space-y-6">
      {initial && (
        <>
          <input
            type="hidden"
            name="id"
            value={initial.id}
          />

          <input
            type="hidden"
            name="version"
            value={initial.version}
          />
        </>
      )}

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-danger-border bg-danger-surface p-4 text-sm text-danger-foreground"
        >
          {state.error}
        </div>
      )}

      <section className={panelClass + " p-6"}>
        <h2 className={sectionClass}>
          Identificación del expediente
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="title" className={labelClass}>
              Título del expediente *
            </label>

            <input
              {...fieldAccessibility("title")}
              id="title"
              name="title"
              defaultValue={initial?.title ?? ""}
              placeholder="Ej. Reclamación por despido improcedente"
              maxLength={180}
              required
              className={inputClass}
            />

            {fieldError("title")}
          </div>

          <div>
            <label
              htmlFor="client_id"
              className={labelClass}
            >
              Cliente *
            </label>

            {initial ? (
              <>
                <input
                  type="hidden"
                  name="client_id"
                  value={initial.client_id}
                />

                <input
                  id="client_id"
                  readOnly
                  value={
                    clients.find(
                      (client) =>
                        client.id === initial.client_id
                    )?.name ?? "Cliente vinculado"
                  }
                  className={inputClass + " bg-app-muted"}
                />

                <p className="mt-1 text-xs text-app-subtle">
                  El cliente no puede modificarse.
                </p>
              </>
            ) : (
              <select
                {...fieldAccessibility("client_id")}
                id="client_id"
                name="client_id"
                defaultValue=""
                required
                className={inputClass}
              >
                <option value="" disabled>
                  Selecciona un cliente
                </option>

                {clients.map((client) => (
                  <option
                    key={client.id}
                    value={client.id}
                  >
                    {client.name}
                  </option>
                ))}
              </select>
            )}

            {fieldError("client_id")}
          </div>

          <div>
            <label
              htmlFor="jurisdiction"
              className={labelClass}
            >
              Jurisdicción *
            </label>

            <select
              {...fieldAccessibility("jurisdiction")}
              id="jurisdiction"
              name="jurisdiction"
              defaultValue={initial?.jurisdiction ?? ""}
              required
              className={inputClass}
            >
              <option value="" disabled>
                Selecciona una jurisdicción
              </option>

              {Object.entries(jurisdictionLabels).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>

            {fieldError("jurisdiction")}
          </div>

          <div>
            <label
              htmlFor="opened_on"
              className={labelClass}
            >
              Fecha de apertura *
            </label>

            <input
              type="date"
              {...fieldAccessibility("opened_on")}
              id="opened_on"
              name="opened_on"
              defaultValue={initial?.opened_on ?? today}
              max={today}
              required
              className={inputClass}
            />

            {fieldError("opened_on")}
          </div>
        </div>
      </section>

      <section className={panelClass + " p-6"}>
        <h2 className={sectionClass}>
          Materia y fase procesal
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          {fields.slice(0, 2).map((field) => (
            <div key={field.name}>
              <label
                htmlFor={field.name}
                className={labelClass}
              >
                {field.label}
              </label>

              <input
                {...fieldAccessibility(field.name)}
                id={field.name}
                name={field.name}
                defaultValue={
                  initial?.[field.name] ?? ""
                }
                placeholder={field.placeholder}
                maxLength={field.maxLength}
                className={inputClass}
              />

              {fieldError(field.name)}
            </div>
          ))}
        </div>
      </section>

      <section className={panelClass + " p-6"}>
        <h2 className={sectionClass}>
          Descripción del asunto
        </h2>

        <label
          htmlFor="description"
          className={labelClass}
        >
          Descripción y antecedentes
        </label>

        <textarea
          {...fieldAccessibility("description")}
          id="description"
          name="description"
          defaultValue={initial?.description ?? ""}
          placeholder="Describe los antecedentes, hechos y objetivos del expediente..."
          maxLength={8000}
          rows={7}
          className={
            inputClass + " h-auto resize-y py-3"
          }
        />

        {fieldError("description")}

        <p className="mt-2 text-xs text-app-subtle">
          Máximo 8.000 caracteres.
        </p>
      </section>

      <section className={panelClass + " p-6"}>
        <h2 className={sectionClass}>
          Datos judiciales y administrativos
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          {fields.slice(2).map((field) => (
            <div key={field.name}>
              <label
                htmlFor={field.name}
                className={labelClass}
              >
                {field.label}
              </label>

              <input
                {...fieldAccessibility(field.name)}
                id={field.name}
                name={field.name}
                defaultValue={
                  initial?.[field.name] ?? ""
                }
                placeholder={field.placeholder}
                maxLength={field.maxLength}
                className={inputClass}
              />

              {fieldError(field.name)}
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href={
            initial
            ? `/expedientes/${initial.id}`
            : "/expedientes"
          }
          className={secondaryClass}
        >
          Cancelar
        </Link>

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
            ? "Guardando..."
            : initial
              ? "Guardar cambios"
              : "Crear expediente"}
        </button>
      </div>
    </form>
  );
}