// Busca expedientes por título, referencia y estado. Mantiene una vista de archivados y conserva los
// filtros en los enlaces de paginación.

import { Suspense } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Eye,
} from "lucide-react";

import { requireWorkspace, type WorkspaceContext } from "@/lib/auth/workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { FilterForm } from "@/components/workspace/filter-form";
import { CaseStatusBadge } from "@/components/workspace/case-status-badge";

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
  type CaseListRow,
  type CaseStatus,
  caseStatusLabels,
  formatCaseDate,
} from "@/lib/cases/model";

type Query = Record<string, string | string[] | undefined>;

const PAGE_SIZE = 25;

// De la URL se toma un solo valor por filtro. Los parámetros repetidos se ignoran.
const one = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : "";

type Props = { searchParams: Promise<Query> };

// Aplica los filtros de organización, estado y archivo antes de pedir el intervalo de filas
// correspondiente.
async function CaseResults({ searchParams, workspace, supabase }: Props & WorkspaceContext) {
  const params = await searchParams;

  const q = one(params.q).trim().slice(0, 150);

  const rawStatus = one(params.status);

  const status = Object.hasOwn(caseStatusLabels, rawStatus)
    ? (rawStatus as CaseStatus)
    : "";

  const archived = one(params.archived) === "yes";

  const page = Math.min(
    100000,
    Math.max(1, Math.floor(Number(one(params.page)) || 1))
  );

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // La consulta parte siempre del despacho actual y añade después los filtros del listado.
  let query = supabase
    .from("cases")
    .select(
      "id, reference, title, jurisdiction, status, opened_on, archived_at, client_id, client:clients(name)",
      { count: "exact" }
    )
    .eq("org_id", workspace.orgId);

  if (archived) {
    query = query.not("archived_at", "is", null);
  } else {
    query = query.is("archived_at", null);
  }

  if (status) {
    query = query.eq("status", status);
  }

  // Búsqueda literal: evitamos introducir caracteres
  // especiales en la expresión de filtrado de PostgREST.
  const safeQuery = q
    .replace(/[(),."\\%_*]/g, " ")
    .trim();

  if (safeQuery) {
    query = query.or(
      `title.ilike.%${safeQuery}%,reference.ilike.%${safeQuery}%`
    );
  }

  // El identificador desempata los expedientes abiertos el mismo día y mantiene un orden estable entre páginas.
  const { data, error, count } = await query
    .order("opened_on", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
    .overrideTypes<(CaseListRow & { client: { name: string } | null })[], { merge: false }>();

  const cases = data ?? [];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const hasError = Boolean(error);

  // Al avanzar o retroceder se conservan el término de búsqueda, el estado y la vista de archivados.
  const pageLink = (next: number) =>
    "/expedientes?" +
    new URLSearchParams({
      q,
      status,
      archived: archived ? "yes" : "no",
      page: String(next),
    }).toString();

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className={panelClass + " flex items-center gap-4 p-5"}>
          <div className="grid size-12 place-items-center rounded-xl bg-success-surface text-success-foreground">
            <BriefcaseBusiness size={24} />
          </div>

          <div>
            <p className="text-sm text-app-subtle">
              Expedientes encontrados
            </p>

            <p className="text-2xl font-semibold">
              {hasError ? "—" : total}
            </p>
          </div>
        </div>
      </div>

      <div className={panelClass}>
        <FilterForm
          key={JSON.stringify([q, status, archived])}
          action="/expedientes"
          className="flex flex-wrap items-end gap-3 border-b border-app-border p-4"
        >
          <div className="min-w-[220px] flex-1">
            <label
              htmlFor="q"
              className="mb-1.5 block text-xs font-medium"
            >
              Buscar expediente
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
                placeholder="Título o referencia..."
                className={inputClass + " pl-9"}
              />
            </div>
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

              {Object.entries(caseStatusLabels).map(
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
              <option value="no">Sin archivar</option>
              <option value="yes">Archivados</option>
            </select>
          </div>

          <button type="submit" className={primaryClass + " h-11"}>
            Buscar
          </button>

          {(q || status || archived) && (
            <Link
              href="/expedientes"
              className={secondaryClass + " h-11"}
            >
              Limpiar
            </Link>
          )}
        </FilterForm>

        {hasError ? (
          <p role="alert" className="p-6 text-sm text-danger-foreground">
            No se pudieron cargar los expedientes.
            Inténtalo de nuevo.
          </p>
        ) : cases.length === 0 ? (
          <EmptyState
            title={
              q || status || archived || total
                ? "No hay resultados"
                : "Aún no tienes expedientes"
            }
            text={
              q || status || archived || total
                ? "Prueba con otros filtros o vuelve al listado."
                : "Los asuntos jurídicos de tu despacho aparecerán aquí."
            }
            href={
              q || status || archived || total
                ? "/expedientes"
                : undefined
            }
            action="Volver al listado"
          />
        ) : (
          <TableViewport label="Listado de expedientes">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="border-b border-app-border bg-app-background text-xs text-app-subtle">
                <tr>
                  <th className="px-5 py-3" scope="col">Referencia</th>
                  <th className="px-5 py-3" scope="col">Expediente</th>
                  <th className="px-5 py-3">Cliente</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3">Apertura</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-app-border">
                {cases.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-app-background"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-medium text-app-accent">
                      <Link
                        href={`/expedientes/${item.id}`}
                        className="hover:underline"
                      >
                        {item.reference}
                      </Link>
                    </td>

                    <td className="min-w-44 px-5 py-4 font-semibold">
                      <Link
                        href={`/expedientes/${item.id}`}
                        className="text-app-accent hover:underline"
                      >
                        {item.title}
                      </Link>
                    </td>

                    <td className="px-5 py-4">
                      <Link
                        href={`/clientes/${item.client_id}`}
                        className="text-app-accent hover:underline"
                      >
                        {item.client?.name ?? "—"}
                      </Link>
                    </td>

                    <td className="px-5 py-4">
                      <CaseStatusBadge
                        status={item.status}
                        archived={Boolean(item.archived_at)}
                      />
                    </td>

                    <td className="px-5 py-4 text-app-subtle">
                      {formatCaseDate(item.opened_on)}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/expedientes/${item.id}`}
                          title="Ver expediente"
                          aria-label={`Ver expediente ${item.reference}`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-app-accent hover:bg-success-surface"
                        >
                          <Eye size={16} />
                          Ver
                        </Link>

                        {!item.archived_at && item.status !== "closed" && (
                          <Link
                            href={`/expedientes/${item.id}/editar`}
                            title="Editar expediente"
                            aria-label={`Editar expediente ${item.reference}`}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-app-accent hover:bg-success-surface"
                          >
                            <Pencil size={15} />
                            Editar
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableViewport>
        )}

        {!hasError && (
          <div className="flex items-center justify-between border-t border-app-border p-4 text-sm text-app-subtle">
            <span>
              {total} expedientes · Página {page} de {pages}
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
    </>
  );
}

async function CasesContent({ searchParams }: Props) {
  const context = await requireWorkspace();
  return (
    <WorkspaceShell workspace={context.workspace}>
      <Heading
        title="Expedientes"
        description="Organiza y supervisa los asuntos jurídicos de tu despacho."
      >
        <Link href="/expedientes/nuevo" className={primaryClass}>
          <Plus size={18} />
          Nuevo expediente
        </Link>
      </Heading>
      <Suspense fallback={<PanelLoadState />}>
        <CaseResults {...context} searchParams={searchParams} />
      </Suspense>
    </WorkspaceShell>
  );
}

// La tabla se carga en el servidor. El estado de espera se muestra mientras llegan los datos del despacho.
export default function CasesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <Suspense fallback={<LoadState />}>
      <CasesContent searchParams={searchParams} />
    </Suspense>
  );
}
