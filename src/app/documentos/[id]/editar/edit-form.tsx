// Permite corregir la información con la que aparece un documento en Casebook. La versión ayuda a
// detectar si otra persona modificó la misma ficha.

"use client";

import { useState, type FormEvent } from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import {
  Save,
  LoaderCircle,
  LockKeyhole,
  AlertCircle,
} from "lucide-react";

import { updateDocumentMetadata } from "../../actions";

import {
  documentCategoryLabels,
  type DocumentCategory,
} from "@/lib/documents/model";

import {
  panelClass,
  inputClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  document: {
    id: string;
    display_name: string;
    category: DocumentCategory;
    description: string | null;
    document_date: string | null;
    version: number;
  };
}

export function EditDocumentForm({
  document,
}: Props) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const labelClass =
    "mb-2 block text-sm font-medium text-app-foreground";

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) return;

    // Leemos el formulario antes de pasar a estado ocupado. Así los controles que se deshabilitan
    // durante el guardado todavía forman parte de los datos enviados.
    const form = new FormData(event.currentTarget);

    setBusy(true);
    setError(null);

    try {
      const result = await updateDocumentMetadata(
        document.id,
        {
          display_name: String(
            form.get("display_name") || ""
          ),

          category: String(form.get("category")),

          description: String(
            form.get("description") || ""
          ),

          document_date:
            String(form.get("document_date") || "") ||
            null,

          version: document.version,
        }
      );

      if (!result.success) {
        setError(result.error);
        return;
      }

      // La ficha vuelve a pedir sus metadatos cuando se guarda para mostrar los cambios y la versión nueva.
      router.push(`/documentos/${document.id}`);
      router.refresh();
    } catch {
      setError("No se pudieron guardar los cambios.");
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
          Información del documento
        </h2>

        <fieldset
          disabled={busy}
          className="space-y-5"
        >
          <div>
            <label
              htmlFor="display_name"
              className={labelClass}
            >
              Nombre del documento *
            </label>

            <input
              id="display_name"
              name="display_name"
              defaultValue={document.display_name}
              required
              maxLength={180}
              className={inputClass}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="category"
                className={labelClass}
              >
                Categoría *
              </label>

              <select
                id="category"
                name="category"
                defaultValue={document.category}
                required
                className={inputClass}
              >
                {Object.entries(
                  documentCategoryLabels
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="document_date"
                className={labelClass}
              >
                Fecha del documento
              </label>

              <input
                id="document_date"
                name="document_date"
                type="date"
                defaultValue={document.document_date || ""}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className={labelClass}
            >
              Descripción
            </label>

            <textarea
              id="description"
              name="description"
              defaultValue={document.description || ""}
              maxLength={2000}
              rows={6}
              className={
                inputClass + " h-auto resize-y py-3"
              }
            />
          </div>
        </fieldset>
      </section>

      <div className="flex items-start gap-3 rounded-xl border border-app-input bg-app-background p-5">
        <LockKeyhole
          size={21}
          className="shrink-0 text-app-accent"
        />

        <div>
          <p className="text-sm font-medium">
            Archivo original protegido
          </p>

          <p className="mt-2 text-sm leading-6 text-app-subtle">
            Puedes modificar los metadatos, pero no
            reemplazar el archivo original ni cambiar
            su cliente o expediente asociado.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg bg-danger-surface p-4 text-sm text-danger-foreground"
        >
          <AlertCircle
            size={18}
            className="shrink-0"
          />

          {error}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        {!busy && (
          <Link
            href={`/documentos/${document.id}`}
            className={secondaryClass}
          >
            Cancelar
          </Link>
        )}

        <button
          type="submit"
          disabled={busy}
          className={primaryClass}
        >
          {busy ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Save size={18} />
          )}

          {busy ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}