// Solicita acceso temporal al archivo privado para previsualizarlo o descargarlo. Trata de forma
// distinta los PDF y los documentos de texto.

"use client";

import { useState } from "react";

import {
  FileText,
  Eye,
  Download,
  RefreshCw,
  ExternalLink,
  LoaderCircle,
  AlertCircle,
  LockKeyhole,
} from "lucide-react";

import { getDocumentFileUrl } from "../actions";

import {
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  id: string;
  name: string;
  mimeType: string;
  available: boolean;
}

export function DocumentViewer({
  id,
  name,
  mimeType,
  available,
}: Props) {
  const [url, setUrl] = useState<string | null>(null);

  const [text, setText] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [expiresAt, setExpiresAt] =
    useState<number | null>(null);

  const isPdf = mimeType === "application/pdf";

  const hasPreview = Boolean(url) || text !== null;

  // Pide una dirección temporal y, para un TXT, lee además su contenido para mostrarlo en la ficha.
  async function loadPreview() {
    if (busy) return;

    setBusy(true);
    setError(null);
    setUrl(null);
    setText(null);

    try {
      const result = await getDocumentFileUrl(id);

      if (!result.success) {
        setError(result.error);
        return;
      }

      if (isPdf) {
        setUrl(result.url);
      } else {
        const response = await fetch(result.url, {
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });

        if (!response.ok) {
          throw new Error("Error de lectura");
        }

        setText(await response.text());
      }

      setExpiresAt(result.expiresAt);
    } catch {
      setError(
        "No se pudo cargar la vista previa del documento."
      );
    } finally {
      setBusy(false);
    }
  }

  // Obtiene una URL firmada para descargar el archivo con el nombre adecuado.
  async function downloadFile() {
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const result = await getDocumentFileUrl(id, true);

      if (!result.success) {
        setError(result.error);
        return;
      }

      const link = document.createElement("a");

      link.href = result.url;
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";

      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setError("No se pudo descargar el documento.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panelClass + " overflow-hidden"}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border p-5">
        <div>
          <h2 className="font-semibold">
            Vista previa
          </h2>

          <p className="mt-1 text-xs text-app-subtle">
            {isPdf ? "Documento PDF" : "Documento de texto"}
          </p>
        </div>

        {available && (
          <div className="flex flex-wrap gap-2">
            {hasPreview && (
              <button
                type="button"
                disabled={busy}
                onClick={loadPreview}
                className={secondaryClass}
                aria-label="Actualizar vista previa"
              >
                <RefreshCw size={16} />
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={downloadFile}
              className={secondaryClass}
            >
              <Download size={17} />
              Descargar
            </button>
          </div>
        )}
      </header>

      {error && (
        <div
          role="alert"
          className="m-4 flex gap-2 rounded-lg bg-danger-surface p-4 text-sm text-danger-foreground"
        >
          <AlertCircle size={18} className="shrink-0" />
          {error}
        </div>
      )}

      {!available ? (
        <div className="flex min-h-80 flex-col items-center justify-center p-8 text-center">
          <LockKeyhole
            size={40}
            className="mb-4 text-app-subtle"
          />

          <h3 className="font-semibold">
            Archivo no disponible
          </h3>

          <p className="mt-2 text-sm text-app-subtle">
            El documento todavía no ha sido almacenado
            y verificado correctamente.
          </p>
        </div>
      ) : busy && !hasPreview ? (
        <div
          role="status"
          className="flex min-h-80 items-center justify-center gap-3 text-sm text-app-subtle"
        >
          <LoaderCircle
            size={24}
            className="animate-spin"
          />

          Cargando documento...
        </div>
      ) : !hasPreview ? (
        <div className="flex min-h-96 flex-col items-center justify-center bg-app-background p-8 text-center">
          <div className="mb-5 grid size-20 place-items-center rounded-2xl bg-app-surface text-app-accent shadow-sm">
            <FileText size={40} />
          </div>

          <h3 className="max-w-md break-all font-semibold">
            {name}
          </h3>

          <p className="mt-2 text-sm text-app-subtle">
            Abre el archivo para consultar su contenido.
          </p>

          <button
            type="button"
            onClick={loadPreview}
            disabled={busy}
            className={primaryClass + " mt-6"}
          >
            <Eye size={18} />
            Abrir documento
          </button>
        </div>
      ) : isPdf && url ? (
        <div>
          <iframe
            src={url}
            title={`Vista previa de ${name}`}
            referrerPolicy="no-referrer"
            className="h-[65svh] min-h-80 w-full sm:h-[75svh] border-0 bg-app-muted"
          />

          <div className="border-t border-app-border p-3">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
            >
              <ExternalLink size={16} />
              Abrir en una pestaña nueva
            </a>
          </div>
        </div>
      ) : (
        <pre className="max-h-[720px] min-h-96 overflow-auto whitespace-pre-wrap break-words bg-app-background p-6 font-mono text-sm leading-7 text-app-foreground">
          {text}
        </pre>
      )}

      {expiresAt && (
        <footer className="flex items-center gap-2 border-t border-app-border p-4 text-xs text-app-subtle">
          <LockKeyhole size={14} />

          Enlace temporal válido hasta las{" "}

          {new Date(expiresAt).toLocaleTimeString(
            "es-ES",
            {
              hour: "2-digit",
              minute: "2-digit",
            }
          )}

          . Puedes actualizarlo cuando lo necesites.
        </footer>
      )}
    </section>
  );
}