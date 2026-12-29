// Muestra documentos desde la ficha de un cliente o de un expediente. El expediente limita la consulta
// a sus archivos, mientras que el cliente reúne todos los suyos.

import Link from "next/link";

import {
  FileText,
  FolderOpen,
  Plus,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

import { requireWorkspace } from "@/lib/auth/workspace";

import {
  documentCategoryLabels,
  formatFileSize,
  formatDocumentDate,
  type DocumentCategory,
} from "@/lib/documents/model";

import {
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  clientId: string;
  caseId?: string;
  canUpload?: boolean;
}

interface RelatedDocument {
  id: string;
  display_name: string;
  category: DocumentCategory;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export async function RelatedDocuments({
  clientId,
  caseId,
  canUpload = true,
}: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  // El panel trae únicamente archivos almacenados y activos. El total se calcula antes de limitar
  // la lista a sus cinco incorporaciones más recientes.
  let query = supabase
    .from("documents")
    .select(
      `
        id,
        display_name,
        category,
        mime_type,
        size_bytes,
        created_at
      `,
      { count: "exact" }
    )
    .eq("org_id", workspace.orgId)
    .eq("client_id", clientId)
    .eq("storage_status", "stored")
    .is("archived_at", null);

  if (caseId) {
    query = query.eq("case_id", caseId);
  }

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(5);

  const documents =
    (data ?? []) as RelatedDocument[];

  const total = count ?? 0;

  // El alta y el listado reciben el mismo ámbito para conservar el contexto de la ficha de origen.
  const params = new URLSearchParams({
    client: clientId,
  });

  if (caseId) {
    params.set("case", caseId);
  }

  const uploadHref =
    `/documentos/nuevo?${params.toString()}`;

  const listHref =
    `/documentos?${params.toString()}`;

  return (
    <section className={panelClass + " overflow-hidden"}>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-app-border p-5">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-success-surface text-app-accent">
            <FolderOpen size={22} />
          </div>

          <div>
            <h2 className="font-semibold">
              Documentación
            </h2>

            <p className="mt-1 text-xs text-app-subtle">
              {error
                ? "Documentos asociados"
                : `${total} ${total === 1 ? "documento disponible" : "documentos disponibles"}`}
            </p>
          </div>
        </div>

        {canUpload && !error && (
          <Link
            href={uploadHref}
            className={primaryClass}
          >
            <Plus size={17} />
            Subir documento
          </Link>
        )}
      </header>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-3 p-6 text-sm text-danger-foreground"
        >
          <AlertCircle size={20} />

          No se pudo cargar la documentación asociada.
        </div>
      ) : documents.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-4 grid size-14 place-items-center rounded-xl bg-app-background text-app-subtle">
            <FolderOpen size={28} />
          </div>

          <h3 className="font-medium">
            Todavía no hay documentos
          </h3>

          <p className="mt-2 max-w-sm text-sm leading-6 text-app-subtle">
            {canUpload
              ? "Incorpora contratos, escritos, resoluciones u otros documentos relacionados."
              : "No hay documentación activa asociada a este registro."}
          </p>

          {canUpload && (
            <Link
              href={uploadHref}
              className={secondaryClass + " mt-5"}
            >
              <Plus size={16} />

              Incorporar primer documento
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="divide-y divide-app-border">
            {documents.map((document) => (
              <Link
                key={document.id}
                href={`/documentos/${document.id}`}
                className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-app-background"
              >
                <div
                  className={
                    "grid size-11 shrink-0 place-items-center rounded-lg " +
                    (document.mime_type === "application/pdf"
                      ? "bg-danger-surface text-danger-foreground"
                      : "bg-info-surface text-info-foreground")
                  }
                >
                  <FileText size={23} />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-medium group-hover:text-app-accent"
                    title={document.display_name}
                  >
                    {document.display_name}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-app-subtle">
                    <span>
                      {documentCategoryLabels[document.category]}
                    </span>

                    <span>·</span>

                    <span>
                      {formatFileSize(document.size_bytes)}
                    </span>

                    <span>·</span>

                    <span>
                      {formatDocumentDate(document.created_at)}
                    </span>
                  </div>
                </div>

                <ArrowRight
                  size={18}
                  className="shrink-0 text-app-subtle transition-transform group-hover:translate-x-1 group-hover:text-app-accent"
                />
              </Link>
            ))}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border px-5 py-4">
            <p className="text-xs text-app-subtle">
              Mostrando {documents.length} de {total}
            </p>

            <Link
              href={listHref}
              className="inline-flex items-center gap-2 text-sm font-medium text-app-accent hover:underline"
            >
              Ver todos los documentos

              <ArrowRight size={16} />
            </Link>
          </footer>
        </>
      )}
    </section>
  );
}