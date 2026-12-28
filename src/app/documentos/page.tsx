// Lista los documentos del despacho con búsqueda, filtros y paginación. Puede limitar el listado a un
// cliente, a un expediente o a ambos.

import { Suspense } from "react";
import Link from "next/link";

import {
  FileText,
  Files,
  Search,
  HardDrive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Eye,
} from "lucide-react";
import { z } from "zod";

import { requireWorkspace, type WorkspaceContext } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { FilterForm } from "@/components/workspace/filter-form";

import {
  Heading,
  EmptyState,
  TableViewport,
  LoadState,
  PanelLoadState,
  inputClass,
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  DocumentStatusBadge,
  ReadingStatusBadge,
} from "@/components/workspace/document-status-badge";

import {
  documentCategoryLabels,
  storageStatusLabels,
  formatFileSize,
  formatDocumentDate,
  type DocumentCategory,
  type DocumentListRow,
  type StorageStatus,
} from "@/lib/documents/model";

type Query = Record<
  string,
  string | string[] | undefined
> & {
  client?: string;
  case?: string;
};

const PAGE_SIZE = 25;

function one(
  value: string | string[] | undefined
) {
  return typeof value === "string" ? value : "";
}

type Props = { searchParams: Promise<Query> };

type RelatedFilters = {
  selectedClientId: string | null;
  selectedCaseId: string | null;
};

// Las consultas usan los filtros de la URL y devuelven únicamente la página del listado que hace falta
// renderizar.
async function DocumentResults({ params, supabase, workspace, selectedClientId, selectedCaseId }:
  WorkspaceContext & RelatedFilters & { params: Query }) {
  const q = one(params.q).trim().slice(0, 150);

  const rawCategory = one(params.category);

  const category = Object.hasOwn(
    documentCategoryLabels,
    rawCategory
  )
    ? (rawCategory as DocumentCategory)
    : "";

  const rawStatus = one(params.status);

  const status = Object.hasOwn(
    storageStatusLabels,
    rawStatus
  )
    ? (rawStatus as StorageStatus)
    : "";

  const archived = one(params.archived) === "yes";

  const page = Math.min(
    100000,
    Math.max(
      1,
      Math.floor(Number(one(params.page)) || 1)
    )
  );

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("documents")
    .select(
      `
        id,
        client_id,
        case_id,
        display_name,
        category,
        mime_type,
        size_bytes,
        storage_status,
        reading_status,
        document_date,
        archived_at,
        created_at,
        client:clients(name),
        linkedCase:cases(id, reference, title)
      `,
      { count: "exact" }
    )
    .eq("org_id", workspace.orgId);

  if (archived) {
    query = query.not("archived_at", "is", null);
  } else {
    query = query.is("archived_at", null);
  }

  if (category) {
    query = query.eq("category", category);
  }

  if (status) {
    query = query.eq("storage_status", status);
  }

  const safeQuery = q
    .replace(/[(),."\\%_*]/g, " ")
    .trim();

  if (safeQuery) {
    query = query.or(
      `display_name.ilike.%${safeQuery}%,description.ilike.%${safeQuery}%`
    );
  }

  if (selectedClientId) {
    query = query.eq("client_id", selectedClientId);
  }

  if (selectedCaseId) {
    query = query.eq("case_id", selectedCaseId);
  }

  const documentsResult = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
    .overrideTypes<(DocumentListRow & {
      client: { name: string } | null;
      linkedCase: { id: string; reference: string; title: string } | null;
    })[], { merge: false }>();

  const documents = documentsResult.data ?? [];

  const total = documentsResult.count ?? 0;

  const pages = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE)
  );

  const hasError = Boolean(documentsResult.error);

  // El listado y la paginación conservan tanto los filtros visibles como el cliente o expediente
  // preseleccionado.
  const hasFilters = Boolean(q || category || status || archived || selectedClientId || selectedCaseId);
  const pageLink = (next: number) => {
    const pagination = new URLSearchParams({
      q,
      category,
      status,
      archived: archived ? "yes" : "no",
      page: String(next),
    });
    if (selectedClientId) pagination.set("client", selectedClientId);
    if (selectedCaseId) pagination.set("case", selectedCaseId);
    return `/documentos?${pagination.toString()}`;
  };

  return (
    <div className={panelClass}>
      {/* Al cambiar los filtros de la URL, el formulario vuelve a cargar sus valores iniciales. */}
      <FilterForm
        key={JSON.stringify([q, category, status, archived, selectedClientId, selectedCaseId])}
        action="/documentos"
        className="flex flex-wrap items-end gap-3 border-b border-app-border p-4"
      >
        {selectedClientId && <input type="hidden" name="client" value={selectedClientId} />}
        {selectedCaseId && <input type="hidden" name="case" value={selectedCaseId} />}
        <div className="min-w-[220px] flex-1">
          <label
            htmlFor="q"
            className="mb-1.5 block text-xs font-medium"
          >
            Buscar documento
          </label>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3.5 text-app-subtle"
            />

            <input
              id="q"
              name="q"
              defaultValue={q}
              maxLength={150}
              placeholder="Nombre o descripción..."
              className={inputClass + " pl-9"}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="category"
            className="mb-1.5 block text-xs font-medium"
          >
            Categoría
          </label>

          <select
            id="category"
            name="category"
            defaultValue={category}
            className={inputClass}
          >
            <option value="">Todas</option>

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
            htmlFor="status"
            className="mb-1.5 block text-xs font-medium"
          >
            Estado
          </label>

          <select
            id="status"
            name="status"
            defaultValue={status}
            className={inputClass}
          >
            <option value="">Todos</option>

            {Object.entries(
              storageStatusLabels
            ).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="archived"
            className="mb-1.5 block text-xs font-medium"
          >
            Vista
          </label>

          <select
            id="archived"
            name="archived"
            defaultValue={archived ? "yes" : "no"}
            className={inputClass}
          >
            <option value="no">
              Sin archivar
            </option>

            <option value="yes">
              Archivados
            </option>
          </select>
        </div>

        <button
          type="submit"
          className={primaryClass + " h-11"}
        >
          Buscar
        </button>

        {(q || category || status || archived) && (
          <Link
            href="/documentos"
            className={secondaryClass + " h-11"}
          >
            Limpiar
          </Link>
        )}
      </FilterForm>

      {hasError ? (
        <p
          role="alert"
          className="p-6 text-sm text-danger-foreground"
        >
          No se pudieron cargar los documentos.
          Inténtalo de nuevo.
        </p>
      ) : documents.length === 0 ? (
        <EmptyState
          title={
            hasFilters || total
              ? "No hay resultados"
              : "Aún no tienes documentos"
          }
          text={
            hasFilters || total
              ? "Prueba con otros filtros de búsqueda."
              : "La documentación de tu despacho aparecerá aquí."
          }
          href={
            hasFilters || total
              ? "/documentos"
              : "/documentos/nuevo"
          }
          action={
            hasFilters || total
              ? "Volver al listado"
              : "Subir primer documento"
          }
        />
      ) : (
        <TableViewport label="Listado de documentos">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="border-b border-app-border bg-app-background text-xs text-app-subtle">
              <tr>
                <th className="px-5 py-3">
                  Documento
                </th>

                <th className="px-5 py-3">
                  Categoría
                </th>

                <th className="px-5 py-3">
                  Cliente / Expediente
                </th>

                <th className="px-5 py-3">
                  Almacenamiento
                </th>

                <th className="px-5 py-3">
                  Lectura para IA
                </th>

                <th className="px-5 py-3">
                  Incorporado
                </th>

                <th className="px-5 py-3 text-right">
                  Acciones
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-app-border">
              {documents.map((document) => {
                const isPdf =
                  document.mime_type ===
                  "application/pdf";

                const linkedCase = document.linkedCase;

                return (
                  <tr
                    key={document.id}
                    className="hover:bg-app-background"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={
                            "grid size-10 shrink-0 place-items-center rounded-lg " +
                            (isPdf
                              ? "bg-danger-surface text-danger-foreground"
                              : "bg-info-surface text-info-foreground")
                          }
                        >
                          <FileText size={20} />
                        </div>

                        <div className="min-w-0">
                          <Link
                            href={`/documentos/${document.id}`}
                            className="block max-w-[260px] truncate font-medium text-app-accent hover:underline"
                            title={document.display_name}
                          >
                            {document.display_name}
                          </Link>

                          <p className="mt-1 text-xs text-app-subtle">
                            {isPdf ? "PDF" : "TXT"}

                            {" · "}

                            {formatFileSize(
                              document.size_bytes
                            )}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      {
                        documentCategoryLabels[
                          document.category
                        ]
                      }
                    </td>

                    <td className="px-5 py-4">
                      <Link
                        href={`/clientes/${document.client_id}`}
                        className="font-medium text-app-accent hover:underline"
                      >
                        {document.client?.name ?? "Cliente"}
                      </Link>

                      {linkedCase ? (
                        <Link
                          href={`/expedientes/${linkedCase.id}`}
                          title={linkedCase.title}
                          className="mt-1 block text-xs text-app-subtle hover:underline"
                        >
                          {linkedCase.reference}
                        </Link>
                      ) : (
                        <p className="mt-1 text-xs text-app-subtle">
                          Sin expediente
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <DocumentStatusBadge
                        status={
                          document.storage_status
                        }
                        archived={Boolean(
                          document.archived_at
                        )}
                      />
                    </td>

                    <td className="px-5 py-4">
                      {document.storage_status ===
                      "stored" ? (
                        <ReadingStatusBadge
                          status={
                            document.reading_status
                          }
                        />
                      ) : (
                        <span className="text-xs text-app-subtle">
                          No disponible
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-app-subtle">
                      {formatDocumentDate(
                        document.created_at
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/documentos/${document.id}`}
                        title="Ver documento"
                        aria-label={`Ver ${document.display_name}`}
                        className="inline-flex items-center justify-center rounded-lg border border-app-border p-2 text-app-accent hover:bg-app-muted"
                      >
                        <Eye size={18} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableViewport>
      )}

      {!hasError && (
        <div className="flex items-center justify-between border-t border-app-border p-4 text-sm text-app-subtle">
          <span>
            {total} documentos · Página {page} de{" "}
            {pages}
          </span>

          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={pageLink(page - 1)}
                className={secondaryClass}
                aria-label="Página anterior"
              >
                <ChevronLeft size={17} />
              </Link>
            )}

            {page < pages && (
              <Link
                href={pageLink(page + 1)}
                className={secondaryClass}
                aria-label="Página siguiente"
              >
                <ChevronRight size={17} />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Calcula los indicadores documentales por separado del listado para que puedan cargarse de forma
// independiente.
async function DocumentMetrics({ supabase, workspace }: WorkspaceContext) {
  const [totalResult, storedResult, indexedResult] = await Promise.all([
    supabase
      .from("documents")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("org_id", workspace.orgId)
      .is("archived_at", null),

    supabase
      .from("documents")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("org_id", workspace.orgId)
      .eq("storage_status", "stored")
      .is("archived_at", null),

    supabase
      .from("documents")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("org_id", workspace.orgId)
      .eq("storage_status", "stored")
      .eq("reading_status", "indexed")
      .is("archived_at", null),
  ]);

  const metrics = [
    {
      label: "Documentos sin archivar",
      value: totalResult.error
        ? "—"
        : totalResult.count ?? 0,
      icon: Files,
      color: "bg-info-surface text-info-foreground",
    },
    {
      label: "Archivos disponibles",
      value: storedResult.error
        ? "—"
        : storedResult.count ?? 0,
      icon: HardDrive,
      color: "bg-success-surface text-success-foreground",
    },
    {
      label: "Documentos indexados",
      value: indexedResult.error
        ? "—"
        : indexedResult.count ?? 0,
      icon: CheckCircle2,
      color: "bg-violet-surface text-violet-foreground",
    },
  ];

  return (
  <div className="mb-6 grid gap-4 md:grid-cols-3">
    {metrics.map((metric) => {
      const Icon = metric.icon;

      return (
        <div
          key={metric.label}
          className={
            panelClass +
            " flex items-center gap-4 p-5"
          }
        >
          <div
            className={
              "grid size-12 shrink-0 place-items-center rounded-xl " +
              metric.color
            }
          >
            <Icon size={24} />
          </div>

          <div>
            <p className="text-sm text-app-subtle">
              {metric.label}
            </p>

            <p className="text-2xl font-semibold">
              {metric.value}
            </p>
          </div>
        </div>
      );
    })}
  </div>
  );
}

// Muestra los nombres del cliente y del expediente que limitan la consulta y enlaza a sus fichas.
async function RelatedFilterSummary({ supabase, workspace, selectedClientId, selectedCaseId }:
  WorkspaceContext & RelatedFilters) {
  const [filterClientResult, filterCaseResult] = await Promise.all([
    selectedClientId
      ? supabase.from("clients").select("id, name")
          .eq("org_id", workspace.orgId).eq("id", selectedClientId).maybeSingle()
      : Promise.resolve({ data: null }),
    selectedCaseId
      ? supabase.from("cases").select("id, reference, title")
          .eq("org_id", workspace.orgId).eq("id", selectedCaseId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const filterClient = filterClientResult.data;
  const filterCase = filterCaseResult.data;

  return (
    <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-app-input bg-app-selected p-4">
      <div>
        <p className="text-sm font-semibold text-app-accent">
          Documentación filtrada
        </p>

        <div className="mt-2 flex flex-wrap gap-2">
          {selectedClientId && (
            <Link
              href={`/clientes/${selectedClientId}`}
              className="rounded-md border border-app-input bg-app-surface px-3 py-1.5 text-xs font-medium text-app-accent hover:underline"
            >
              Cliente: {filterClient?.name ?? "No disponible"}
            </Link>
          )}

          {selectedCaseId && (
            <Link
              href={`/expedientes/${selectedCaseId}`}
              className="rounded-md border border-app-input bg-app-surface px-3 py-1.5 text-xs font-medium text-app-accent hover:underline"
            >
              Expediente: {filterCase?.reference ?? "No disponible"}
            </Link>
          )}
        </div>
      </div>

      <Link href="/documentos" className={secondaryClass}>
        Quitar filtros
      </Link>
    </section>
  );
}

async function DocumentsContent({ searchParams }: Props) {
  const [context, params] = await Promise.all([requireWorkspace(), searchParams]);

  const clientId = z.string().uuid().safeParse(params.client);
  const caseId = z.string().uuid().safeParse(params.case);
  const selectedClientId = clientId.success ? clientId.data : null;
  const selectedCaseId = caseId.success ? caseId.data : null;
  const hasRelatedFilters = Boolean(selectedClientId || selectedCaseId);
  const relatedFilters = { selectedClientId, selectedCaseId };

  const uploadParams = new URLSearchParams();
  if (selectedClientId) uploadParams.set("client", selectedClientId);
  if (selectedCaseId) uploadParams.set("case", selectedCaseId);
  const newDocumentHref = hasRelatedFilters
    ? `/documentos/nuevo?${uploadParams.toString()}`
    : "/documentos/nuevo";

  return (
    <WorkspaceShell workspace={context.workspace}>
      <Heading
        title="Documentos"
        description="Gestiona y organiza la documentación jurídica de tu despacho."
      >
        <Link
          href={newDocumentHref}
          className={primaryClass}
        >
          <Plus size={18} />

          Nuevo documento
        </Link>
      </Heading>
      {hasRelatedFilters && (
        <Suspense fallback={<div className="mb-6"><PanelLoadState /></div>}>
          <RelatedFilterSummary {...context} {...relatedFilters} />
        </Suspense>
      )}
      <Suspense fallback={<div className="mb-6"><PanelLoadState /></div>}>
        <DocumentMetrics {...context} />
      </Suspense>
      <Suspense fallback={<PanelLoadState />}>
        <DocumentResults {...context} {...relatedFilters} params={params} />
      </Suspense>
    </WorkspaceShell>
  );
}

export default function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <Suspense fallback={<LoadState />}>
      <DocumentsContent searchParams={searchParams} />
    </Suspense>
  );
}
