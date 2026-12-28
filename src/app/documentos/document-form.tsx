// Coordina la carga de un archivo desde el navegador. Conserva la reserva mientras se sube el binario y
// permite retomar la finalización si hubo un fallo recuperable.

"use client";

import {
  useRef,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import {
  UploadCloud,
  FileText,
  X,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Save,
} from "lucide-react";

import {
  reserveDocument,
  finalizeDocument,
  failDocumentUpload,
} from "./actions";

import { createClient } from "@/lib/supabase/client";

import {
  documentCategoryLabels,
  MAX_DOCUMENT_SIZE,
  formatFileSize,
} from "@/lib/documents/model";

import {
  inputClass,
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface ClientOption {
  id: string;
  name: string;
}

interface CaseOption {
  id: string;
  client_id: string;
  reference: string;
  title: string;
}

interface Props {
  clients: ClientOption[];
  cases: CaseOption[];
  initialClientId?: string;
  initialCaseId?: string;
}

// Cada etapa distingue la selección del archivo, la subida del binario y la confirmación del servidor.
type Stage =
  | "idle"
  | "reserving"
  | "uploading"
  | "verifying"
  | "complete";

const stageLabels: Record<Stage, string> = {
  idle: "",
  reserving: "Preparando la subida…",
  uploading: "Subiendo el archivo…",
  verifying: "Verificando la integridad…",
  complete: "Documento guardado",
};

export function DocumentForm({
  clients,
  cases,
  initialClientId = "",
  initialCaseId = "",
}: Props) {
  const router = useRouter();

  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [name, setName] = useState("");

  const [clientId, setClientId] =
    useState(initialClientId);

  const [caseId, setCaseId] =
    useState(initialCaseId);

  const [dragging, setDragging] =
    useState(false);

  const [stage, setStage] =
    useState<Stage>("idle");

  const [error, setError] =
    useState<string | null>(null);

  const [duplicate, setDuplicate] =
    useState(false);

  const [reservationId, setReservationId] =
    useState<string | null>(null);

  const [completedDocumentId, setCompletedDocumentId] =
    useState<string | null>(null);

  const busy =
    stage !== "idle" &&
    stage !== "complete";

  const availableCases = cases.filter(
    (item) => item.client_id === clientId
  );

  const labelClass =
    "mb-1.5 block text-sm font-medium text-app-foreground";

  // Comprueba el tipo y el tamaño antes de pedir una reserva al servidor.
  function selectFile(selected: File) {
    setError(null);

    const extension = selected.name
      .split(".")
      .pop()
      ?.toLowerCase();

    if (
      extension !== "pdf" &&
      extension !== "txt"
    ) {
      setError("Solo se permiten archivos PDF y TXT.");
      return;
    }

    if (
      selected.size === 0 ||
      selected.size > MAX_DOCUMENT_SIZE
    ) {
      setError(
        "El archivo debe tener un tamaño máximo de 10 MiB y no estar vacío."
      );

      return;
    }

    setFile(selected);
    setName(selected.name.slice(0, 180));
  }

  // Vuelve a dejar la selección local sin archivo para que pueda elegirse otro.
  function removeFile() {
    setFile(null);
    setName("");
    setError(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  // Finaliza una reserva existente y conserva el identificador real del documento al mostrar la
  // confirmación.
  async function completeReservation(id: string) {
    setStage("verifying");

    const result = await finalizeDocument(id);

    if (!result.success) {
      setError(result.error);
      setStage("idle");
      return;
    }

    setReservationId(null);
    setCompletedDocumentId(result.id);
    setDuplicate(result.duplicate);
    setStage("complete");

    router.refresh();
  }

  // Valida el formulario, reserva una ubicación, sube el archivo a Storage y pide al servidor que
  // verifique el resultado.
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy || stage === "complete") {
      return;
    }

    setError(null);

    if (!file || !clientId) {
      setError(
        "Selecciona un archivo y un cliente."
      );

      return;
    }

    if (reservationId) {
      try {
        await completeReservation(reservationId);
      } catch {
        setError("No se pudo verificar el documento.");
        setStage("idle");
      }

      return;
    }

    const form = new FormData(
      event.currentTarget
    );

    const mimeType = file.name
      .toLowerCase()
      .endsWith(".pdf")
      ? "application/pdf"
      : "text/plain";

    let id: string | null = null;
    let uploaded = false;

    try {
      setStage("reserving");

      const reservation = await reserveDocument({
        client_id: clientId,
        case_id: caseId || null,
        display_name: name,
        category: String(form.get("category")),
        description: String(
          form.get("description") || ""
        ),
        document_date:
          String(form.get("document_date") || "") ||
          null,
        mime_type: mimeType,
        size_bytes: file.size,
      });

      if (!reservation.success) {
        setError(reservation.error);
        setStage("idle");
        return;
      }

      id = reservation.id;

      setStage("uploading");

      const supabase = createClient();

      const { error: uploadError } =
        await supabase.storage
          .from("legal-documents")
          .upload(
            reservation.storageKey,
            file,
            {
              contentType: mimeType,
              upsert: false,
            }
          );

      if (uploadError) {
        await failDocumentUpload(id);

        setError(
          "No se pudo subir el archivo. Inténtalo de nuevo."
        );

        setStage("idle");
        return;
      }

      uploaded = true;
      setReservationId(id);

      await completeReservation(id);
    } catch {
      if (id && !uploaded) {
        try {
          await failDocumentUpload(id);
        } catch {
          // La reserva podrá revisarse posteriormente.
        }
      }

      setError(
        "Se produjo un error durante la operación."
      );

      setStage("idle");
    }
  }

  // Cierra una reserva que quedó pendiente y permite empezar de nuevo con otro archivo.
  async function discardReservation() {
    if (!reservationId) return;

    setStage("verifying");

    try {
      await failDocumentUpload(reservationId);

      setReservationId(null);
      setError(null);
    } catch {
      setError("No se pudo descartar la reserva.");
    } finally {
      setStage("idle");
    }
  }

  if (stage === "complete") {
    return (
      <section
        className={
          panelClass +
          " mx-auto max-w-2xl p-10 text-center"
        }
      >
        <CheckCircle2
          size={52}
          className="mx-auto mb-5 text-success-foreground"
        />

        <h2 className="text-xl font-semibold">
          Documento guardado correctamente
        </h2>

        <p className="mt-3 text-sm text-app-subtle">
          El archivo se ha almacenado y verificado.
          Ya está disponible en el gestor documental.
        </p>

        {duplicate && (
          <p className="mt-5 rounded-lg bg-warning-surface p-4 text-sm text-warning-foreground">
            Existe otro archivo con contenido idéntico
            asociado a este cliente.
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {completedDocumentId && (
            <Link
              href={`/documentos/${completedDocumentId}`}
              className={primaryClass}
            >
              Abrir documento
            </Link>
          )}

          {caseId ? (
            <Link
              href={`/expedientes/${caseId}`}
              className={secondaryClass}
            >
              Volver al expediente
            </Link>
          ) : clientId ? (
            <Link
              href={`/clientes/${clientId}`}
              className={secondaryClass}
            >
              Volver al cliente
            </Link>
          ) : (
            <Link
              href="/documentos"
              className={secondaryClass}
            >
              Ver documentos
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setStage("idle");
              setCompletedDocumentId(null);
              setDuplicate(false);
              removeFile();
            }}
            className={secondaryClass}
          >
            Subir otro documento
          </button>
        </div>
      </section>
    );
  }

  const locked = busy || Boolean(reservationId);

  return (
    <form
      onSubmit={handleSubmit}
      className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="min-w-0 space-y-6">
        <section className={panelClass + " p-6"}>
          <h2 className="mb-2 text-lg font-semibold">
            Seleccionar archivo
          </h2>

          <p className="mb-5 text-sm text-app-subtle">
            Incorpora un documento al archivo jurídico.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            className="hidden"
            disabled={locked}
            onChange={(event) => {
              const selected =
                event.target.files?.[0];

              if (selected) {
                selectFile(selected);
              }
            }}
          />

          {!file ? (
            <button
              type="button"
              disabled={locked}
              onClick={() =>
                inputRef.current?.click()
              }
              onDragOver={(event) => {
                event.preventDefault();

                if (!locked) {
                  setDragging(true);
                }
              }}
              onDragLeave={() =>
                setDragging(false)
              }
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);

                if (locked) return;

                const selected =
                  event.dataTransfer.files[0];

                if (selected) {
                  selectFile(selected);
                }
              }}
              className={
                "flex min-h-56 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors " +
                (dragging
                  ? "border-app-accent bg-success-surface"
                  : "border-app-input bg-app-background hover:border-app-accent")
              }
            >
              <UploadCloud
                size={38}
                className="mb-4 text-app-accent"
              />

              <span className="font-semibold">
                Arrastra tu archivo hasta aquí
              </span>

              <span className="mt-2 text-sm text-app-subtle">
                o haz clic para seleccionarlo
              </span>

              <span className="mt-4 text-xs text-app-subtle">
                PDF o TXT · Máximo 10 MiB
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-4 rounded-xl border border-app-input bg-app-background p-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-success-surface text-app-accent">
                <FileText size={25} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {file.name}
                </p>

                <p className="mt-1 text-sm text-app-subtle">
                  {formatFileSize(file.size)}
                </p>
              </div>

              <button
                type="button"
                disabled={locked}
                onClick={removeFile}
                aria-label="Eliminar archivo seleccionado"
                className="rounded-lg p-2 text-app-subtle hover:bg-danger-surface hover:text-danger-foreground disabled:opacity-40"
              >
                <X size={19} />
              </button>
            </div>
          )}
        </section>

        <section className={panelClass + " p-6"}>
          <h2 className="mb-5 text-lg font-semibold">
            Información del documento
          </h2>

          <fieldset
            disabled={locked}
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
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                required
                maxLength={180}
                placeholder="Ej. Contrato de arrendamiento"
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
                  defaultValue="other"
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
                maxLength={2000}
                rows={5}
                placeholder="Añade información relevante sobre el documento..."
                className={
                  inputClass + " h-auto resize-y py-3"
                }
              />
            </div>
          </fieldset>
        </section>
      </div>

      <aside className="space-y-6">
        <section className={panelClass + " p-5"}>
          <h2 className="mb-5 font-semibold">
            Vinculación jurídica
          </h2>

          <fieldset
            disabled={locked}
            className="space-y-5"
          >
            <div>
              <label
                htmlFor="client_id"
                className={labelClass}
              >
                Cliente *
              </label>

              <select
                id="client_id"
                value={clientId}
                required
                onChange={(event) => {
                  setClientId(event.target.value);
                  setCaseId("");
                }}
                className={inputClass}
              >
                <option value="">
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
            </div>

            <div>
              <label
                htmlFor="case_id"
                className={labelClass}
              >
                Expediente
              </label>

              <select
                id="case_id"
                value={caseId}
                disabled={!clientId || locked}
                onChange={(event) =>
                  setCaseId(event.target.value)
                }
                className={inputClass}
              >
                <option value="">
                  Sin expediente asociado
                </option>

                {availableCases.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.reference} - {item.title}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-app-subtle">
                Solo se muestran expedientes disponibles
                del cliente seleccionado.
              </p>
            </div>
          </fieldset>
        </section>

        <section className={panelClass + " p-5"}>
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck
              size={21}
              className="text-app-accent"
            />

            <h2 className="font-semibold">
              Almacenamiento seguro
            </h2>
          </div>

          <ul className="space-y-3 text-sm text-app-subtle">
            <li>✓ Almacenamiento privado</li>
            <li>✓ Acceso limitado al despacho</li>
            <li>✓ Verificación del formato</li>
            <li>✓ Integridad mediante SHA-256</li>
            <li>✓ Registro de auditoría</li>
          </ul>
        </section>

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

        <div role="status">
          {busy && (
            <ol aria-label="Progreso de la subida" className="space-y-2 rounded-lg border border-app-border bg-app-surface p-4 text-sm">
              {([
                ["reserving", "Preparación"],
                ["uploading", "Subida"],
                ["verifying", "Verificación"],
              ] as const).map(([step, label]) => (
                <li key={step} aria-current={stage === step ? "step" : undefined}>
                  {stage === step ? (
                    <span className="flex items-center gap-2 font-semibold text-app-accent">
                      <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" />
                      {stageLabels[step]}
                    </span>
                  ) : <span className="text-app-subtle">{label}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>

        <button
          type="submit"
          disabled={
            busy || !file || !clientId
          }
          className={
            primaryClass +
            " w-full disabled:opacity-50"
          }
        >
          {busy ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Save size={18} />
          )}

          {busy
            ? stageLabels[stage]
            : reservationId
              ? "Reintentar verificación"
              : "Guardar documento"}
        </button>

        {reservationId && !busy ? (
          <button
            type="button"
            onClick={discardReservation}
            className={secondaryClass + " w-full"}
          >
            Descartar reserva
          </button>
        ) : !busy ? (
          <Link
            href="/documentos"
            className={secondaryClass + " w-full"}
          >
            Cancelar
          </Link>
        ) : null}
      </aside>
    </form>
  );
}
