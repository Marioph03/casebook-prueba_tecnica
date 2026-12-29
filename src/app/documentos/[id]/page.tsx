// Carga la ficha completa de un documento. Reúne su vista previa, la información de archivo, sus
// relaciones y el estado del análisis.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";
import {
  documentCategoryLabels,
  formatDocumentDate,
  formatFileSize,
  type DocumentDetail,
} from "@/lib/documents/model";
import { DocumentStatusBadge, ReadingStatusBadge } from "@/components/workspace/document-status-badge";
import { Heading, LoadState, panelClass, primaryClass } from "@/components/workspace/ui";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import { DocumentArchiveAction } from "./archive-action";
import { DocumentIndexing } from "./document-indexing";
import { DocumentViewer } from "./document-viewer";

type Props = { params: Promise<{ id: string }> };

type DocumentRecord = Pick<DocumentDetail,
  "id" | "display_name" | "category" | "description" | "document_date" | "created_at" |
  "mime_type" | "size_bytes" | "storage_status" | "reading_status" | "archived_at" | "version" |
  "pages_processed" | "pages_total" | "sha256"
> & {
  client: { id: string; name: string } | null;
  linkedCase: { id: string; reference: string } | null;
};

async function DocumentContent({ params }: Props) {
  const { supabase, workspace } = await requireWorkspace();
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) notFound();

  // La consulta usa la sesión del despacho y el archivo se solicita solo al pulsar el visor.
  const { data: document, error } = await supabase
    .from("documents")
    .select(`
      id, display_name, category, description, document_date, created_at,
      mime_type, size_bytes, storage_status, reading_status, archived_at, version,
      pages_processed, pages_total, sha256,
      client:clients(id, name), linkedCase:cases(id, reference)
    `)
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<DocumentRecord, { merge: false }>();

  if (error) throw new Error("No se pudo cargar el documento.");
  if (!document) notFound();

  // La disponibilidad del archivo y el estado de archivo de la ficha condicionan las acciones de
  // edición.
  const available = document.storage_status === "stored";
  const archived = Boolean(document.archived_at);

  return (
    <WorkspaceShell workspace={workspace}>
      <Link href="/documentos" className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline">
        <ArrowLeft size={16} />
        Volver a documentos
      </Link>

      <Heading title={document.display_name} description={documentCategoryLabels[document.category]}>
        {available && (
          <div className="flex flex-wrap gap-2">
            {!archived && (
              <Link href={`/documentos/${id}/editar`} className={primaryClass}>
                <Pencil size={17} />
                Editar documento
              </Link>
            )}
            <DocumentArchiveAction id={id} archived={archived} version={document.version} />
          </div>
        )}
      </Heading>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <DocumentViewer id={id} name={document.display_name} mimeType={document.mime_type} available={available} />

        <aside className="space-y-6">
          <section className={panelClass + " p-5"}>
            <h2 className="mb-4 font-semibold">Datos del documento</h2>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Almacenamiento</dt>
                <dd><DocumentStatusBadge status={document.storage_status} archived={archived} /></dd>
              </div>
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Lectura para Casebook AI</dt>
                <dd><ReadingStatusBadge status={document.reading_status} /></dd>
              </div>
              {document.client && (
                <div>
                  <dt className="mb-1 text-xs text-app-subtle">Cliente</dt>
                  <dd><Link href={`/clientes/${document.client.id}`} className="text-app-accent hover:underline">{document.client.name}</Link></dd>
                </div>
              )}
              {document.linkedCase && (
                <div>
                  <dt className="mb-1 text-xs text-app-subtle">Expediente</dt>
                  <dd><Link href={`/expedientes/${document.linkedCase.id}`} className="text-app-accent hover:underline">{document.linkedCase.reference}</Link></dd>
                </div>
              )}
              {document.document_date && (
                <div>
                  <dt className="mb-1 text-xs text-app-subtle">Fecha del documento</dt>
                  <dd>{formatDocumentDate(document.document_date)}</dd>
                </div>
              )}
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Incorporado</dt>
                <dd>{formatDocumentDate(document.created_at)}</dd>
              </div>
              {document.description && (
                <div>
                  <dt className="mb-1 text-xs text-app-subtle">Descripción</dt>
                  <dd className="whitespace-pre-wrap break-words">{document.description}</dd>
                </div>
              )}
            </dl>
          </section>

          <DocumentIndexing
            id={document.id}
            status={document.reading_status}
            pagesProcessed={document.pages_processed}
            pagesTotal={document.pages_total}
            available={available}
            archived={archived}
          />

          <details className={panelClass + " min-w-0"}>
            <summary className="cursor-pointer rounded-xl px-5 py-4 text-sm font-semibold">Datos técnicos</summary>
            <dl className="space-y-3 border-t border-app-border px-5 py-4 text-sm">
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Formato</dt>
                <dd className="break-all font-mono text-xs">{document.mime_type}</dd>
              </div>
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Tamaño</dt>
                <dd>{formatFileSize(document.size_bytes)}</dd>
              </div>
              <div>
                <dt className="mb-1 text-xs text-app-subtle">Huella SHA-256</dt>
                <dd className="break-all font-mono text-xs">{document.sha256 ?? "No disponible"}</dd>
              </div>
            </dl>
          </details>
        </aside>
      </div>
    </WorkspaceShell>
  );
}

export default function DocumentPage({ params }: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <DocumentContent params={params} />
    </Suspense>
  );
}
