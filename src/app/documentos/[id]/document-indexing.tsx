// Explica el estado de lectura del documento y permite iniciar su análisis. Muestra las páginas
// procesadas y los avisos devueltos por el servidor.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Sparkles,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileSearch,
} from "lucide-react";

import {
  indexDocument,
} from "../indexing-actions";

import {
  ReadingStatusBadge,
} from "@/components/workspace/document-status-badge";

import {
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  type ReadingStatus,
} from "@/lib/documents/model";

interface Props {
  id: string;
  status: ReadingStatus;
  pagesProcessed: number;
  pagesTotal: number | null;
  available: boolean;
  archived: boolean;
}

export function DocumentIndexing({
  id,
  status,
  pagesProcessed,
  pagesTotal,
  available,
  archived,
}: Props) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [message, setMessage] =
    useState<string | null>(null);

  // Antes de analizar, el archivo debe estar disponible en Storage y la ficha debe seguir activa.
  const canIndex =
    available && !archived;

  // Un intento que terminó sin texto también cuenta como procesado. La interfaz lo distingue de
  // un archivo que todavía no se ha analizado.
  const processed =
    status === "indexed" ||
    status === "partial" ||
    status === "no_text";

  // Solicita la lectura al servidor y actualiza la ficha con el estado que devolvió el análisis.
  async function handleIndex() {
    if (busy || !canIndex) return;

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const result =
        await indexDocument(id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      if (result.status === "no_text") {
        setMessage(
          "No se ha encontrado texto extraíble en el documento."
        );
      } else {
        setMessage(
          `Análisis ${result.status === "partial" ? "parcial" : "completado"}: ${result.chunks} fragmentos indexados.`
        );
      }

      router.refresh();
    } catch {
      setError(
        "Se ha producido un error durante el análisis."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panelClass + " p-5"}>
      <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-success-surface text-app-accent">
          <Sparkles size={23} />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">
            Lectura para Casebook AI
          </h2>

          <p className="mt-1 text-xs leading-5 text-app-subtle">
            Prepara el contenido del documento
            para realizar consultas con Casebook AI.
          </p>
        </div>
      </header>

      <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-app-background p-3">
        <span className="text-sm font-medium">
          Estado de lectura
        </span>

        <ReadingStatusBadge status={status} />
      </div>

      {pagesTotal !== null && (
        <div className="mb-5">
          <div className="mb-2 flex justify-between text-xs text-app-subtle">
            <span>Páginas procesadas</span>

            <span>
              {pagesProcessed} de {pagesTotal}
            </span>
          </div>

          <div role="progressbar"
            aria-label="Páginas procesadas"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, pagesTotal)}
            aria-valuenow={Math.min(pagesProcessed, Math.max(1, pagesTotal))}
            className="h-2 overflow-hidden rounded-full bg-app-muted">
            <div
              className="h-full rounded-full bg-app-control"
              style={{
                width: `${Math.min(
                  100,
                  (pagesProcessed /
                    Math.max(1, pagesTotal)) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {status === "indexed" && (
        <div className="mb-4 flex items-start gap-2 rounded-lg bg-success-surface p-3 text-xs leading-5 text-success-foreground">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0"
          />

          El documento está preparado para
          realizar consultas sobre su contenido.
        </div>
      )}

      {status === "partial" && (
        <div className="mb-4 rounded-lg bg-warning-surface p-3 text-xs leading-5 text-warning-foreground">
          El documento se ha procesado parcialmente.
          Algunas páginas pueden no contener texto
          extraíble o superar el límite de análisis.
        </div>
      )}

      {status === "no_text" && (
        <div className="mb-4 rounded-lg bg-warning-surface p-3 text-xs leading-5 text-warning-foreground">
          No se ha encontrado texto extraíble.
          Puede tratarse de un documento escaneado.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg bg-danger-surface p-3 text-xs text-danger-foreground"
        >
          <AlertCircle
            size={17}
            className="shrink-0"
          />

          {error}
        </div>
      )}

      {message && (
        <p
          role="status"
          className="mb-4 text-xs text-app-accent"
        >
          {message}
        </p>
      )}

      {canIndex ? (
        <button
          type="button"
          disabled={busy}
          onClick={handleIndex}
          className={
            (processed
              ? secondaryClass
              : primaryClass) +
            " w-full"
          }
        >
          {busy ? (
            <LoaderCircle
              size={17}
              className="animate-spin"
            />
          ) : processed ? (
            <RefreshCw size={17} />
          ) : (
            <FileSearch size={17} />
          )}

          {busy
            ? "Analizando documento..."
            : processed
              ? "Volver a analizar"
              : "Analizar documento"}
        </button>
      ) : (
        <p className="text-xs text-app-subtle">
          El documento no está disponible
          para su análisis.
        </p>
      )}

      <p className="mt-3 text-center text-[11px] leading-5 text-app-subtle">
        Hasta 25 páginas por PDF.
        El archivo original no se modifica.
      </p>
    </section>
  );
}