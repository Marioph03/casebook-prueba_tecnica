// Lista las actuaciones del despacho con filtros por expediente, tipo, prioridad, estado y vencimiento.
// También muestra su origen y las acciones disponibles.

import { Suspense } from "react";
import Link from "next/link";

import {
  Plus,
  Search,
  Pencil,
  ListTodo,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { FilterForm } from "@/components/workspace/filter-form";

import {
  Heading,
  LoadState,
  EmptyState,
  TableViewport,
  inputClass,
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  TaskStatusBadge,
  TaskPriorityBadge,
} from "@/components/workspace/task-badges";

import {
  taskStatusLabels,
  taskPriorityLabels,
  taskTypeLabels,
  isTaskOverdue,
  isTaskOpen,
  formatTaskDate,
  getMadridTime,
  getMadridToday,
  type TaskListRow,
  type TaskStatus,
  type TaskPriority,
  type TaskType,
} from "@/lib/tasks/model";

import { TaskStatusAction } from "./task-status-action";

const PAGE_SIZE = 25;

interface Query {
  case?: string;
  q?: string;
  status?: string;
  priority?: string;
  type?: string;
  overdue?: string;
  page?: string;
}

interface Props {
  searchParams: Promise<Query>;
}

async function Content({ searchParams }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const params = await searchParams;

  const parsedCaseId = z.string().uuid().safeParse(params.case);
  const caseId = parsedCaseId.success ? parsedCaseId.data : "";
  const newTaskHref = caseId ? `/tareas/nueva?case=${caseId}` : "/tareas/nueva";

  const q = (params.q ?? "").trim().slice(0, 150);

  const status =
    Object.hasOwn(taskStatusLabels, params.status ?? "")
      ? params.status as TaskStatus
      : "";

  const priority =
    Object.hasOwn(taskPriorityLabels, params.priority ?? "")
      ? params.priority as TaskPriority
      : "";

  const type =
    Object.hasOwn(taskTypeLabels, params.type ?? "")
      ? params.type as TaskType
      : "";

  const overdueOnly = params.overdue === "yes";

  const page = Math.max(
    1,
    Math.min(
      100000,
      Number.parseInt(params.page ?? "1", 10) || 1
    )
  );

  const now = new Date();
  const today = getMadridToday(now);

  const currentTime = getMadridTime(now);

  // El filtro incluye fechas anteriores a hoy y horas que ya pasaron para las tareas que vencen hoy.
  const overdueFilter =
    `due_date.lt.${today},and(due_date.eq.${today},due_time.lt.${currentTime})`;

  let query = supabase
    .from("tasks")
    .select("*", { count: "exact" })
    .eq("org_id", workspace.orgId);

  if (caseId) {
    query = query.eq("case_id", caseId);
  }

  if (q) {
    const safeQuery = q.replace(/[(),."\\%_*]/g, " ").trim();

    if (safeQuery) {
      query = query.ilike("title", `%${safeQuery}%`);
    }
  }

  if (status) {
    query = query.eq("status", status);
  }

  if (priority) {
    query = query.eq("priority", priority);
  }

  if (type) {
    query = query.eq("type", type);
  }

  if (overdueOnly) {
    query = query
      .in("status", ["pending", "in_progress"])
      .or(overdueFilter);
  }

  // Los indicadores parten del despacho completo. Los filtros del listado se construyen en otra
  // consulta.
  const countQuery = () =>
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("org_id", workspace.orgId);

  const [
    result,
    totalResult,
    openResult,
    completedResult,
    overdueResult,
  ] = await Promise.all([
    query
      .order("due_date", {
        ascending: true,
        nullsFirst: false,
      })
      .order("due_time", {
        ascending: true,
        nullsFirst: false,
      })
      .order("id", { ascending: true })
      .range(
        (page - 1) * PAGE_SIZE,
        page * PAGE_SIZE - 1
      ),

    countQuery(),

    countQuery().in("status", [
      "pending",
      "in_progress",
    ]),

    countQuery().eq("status", "completed"),

    countQuery()
      .in("status", ["pending", "in_progress"])
      .or(overdueFilter),
  ]);

  const tasks = (result.data ?? []) as TaskListRow[];

  const totalPages = Math.max(
    1,
    Math.ceil((result.count ?? 0) / PAGE_SIZE)
  );

  const caseIds = [
    ...new Set(tasks.map((task) => task.case_id)),
  ];

  // Se cargan juntos los expedientes de la página visible para mostrar referencias y determinar qué
  // tareas se pueden modificar.
  const casesResult = caseIds.length
    ? await supabase
        .from("cases")
        .select("id, reference, title, status, archived_at")
        .eq("org_id", workspace.orgId)
        .in("id", caseIds)
    : { data: [], error: null };

  const casesById = new Map(
    (casesResult.data ?? []).map(
      (item) => [item.id, item]
    )
  );

  const metrics = [
    {
      label: "Total de tareas",
      value: totalResult.error ? "—" : totalResult.count ?? 0,
      icon: ListTodo,
      color: "bg-success-surface text-success-foreground",
    },
    {
      label: "Tareas abiertas",
      value: openResult.error ? "—" : openResult.count ?? 0,
      icon: Clock,
      color: "bg-info-surface text-info-foreground",
    },
    {
      label: "Completadas",
      value: completedResult.error ? "—" : completedResult.count ?? 0,
      icon: CheckCircle2,
      color: "bg-success-surface text-success-foreground",
    },
    {
      label: "Vencidas",
      value: overdueResult.error ? "—" : overdueResult.count ?? 0,
      icon: AlertTriangle,
      color: "bg-danger-surface text-danger-foreground",
    },
  ];

  // La siguiente página conserva tanto los filtros visibles como el expediente del que se inició la
  // búsqueda.
  function pageHref(nextPage: number) {
    const search = new URLSearchParams();

    if (q) search.set("q", q);
    if (status) search.set("status", status);
    if (priority) search.set("priority", priority);
    if (type) search.set("type", type);
    if (overdueOnly) search.set("overdue", "yes");

    search.set("page", String(nextPage));

    if (caseId) search.set("case", caseId);

    return `/tareas?${search.toString()}`;
  }

  return (
    <WorkspaceShell workspace={workspace}>
      <Heading
        title="Tareas"
        description="Organiza las actuaciones y los vencimientos de tu despacho."
      >
        <Link href={newTaskHref} className={primaryClass}>
          <Plus size={18} />
          Nueva tarea
        </Link>
      </Heading>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <section
            key={metric.label}
            className={panelClass + " p-5"}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-app-subtle">
                {metric.label}
              </p>

              <div className={
                "grid size-10 place-items-center rounded-lg " +
                metric.color
              }>
                <metric.icon size={21} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-semibold">
              {metric.value}
            </p>
          </section>
        ))}
      </div>

      {caseId && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-app-border bg-success-surface p-4">
          <div>
            <p className="text-sm font-medium text-app-accent">
              Mostrando tareas de un expediente
            </p>

            <Link
              href={`/expedientes/${caseId}`}
              className="mt-1 inline-block text-xs text-app-accent hover:underline"
            >
              Volver al expediente
            </Link>
          </div>

          <Link href="/tareas" className={secondaryClass}>
            Quitar filtro
          </Link>
        </div>
      )}

      <section className={panelClass + " overflow-hidden"}>
        <FilterForm
          key={JSON.stringify([caseId, q, status, priority, type, overdueOnly])}
          action="/tareas"
          className="grid gap-3 border-b border-app-border p-5 md:grid-cols-2 xl:grid-cols-5"
        >
          {caseId && (
            <input type="hidden" name="case" value={caseId} />
          )}

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3.5 text-app-subtle"
            />

            <input
              name="q"
              aria-label="Buscar tareas"
              defaultValue={q}
              placeholder="Buscar tareas..."
              className={inputClass + " pl-9"}
            />
          </div>

          <select
            name="status"
            aria-label="Estado"
            defaultValue={status}
            className={inputClass}
          >
            <option value="">Todos los estados</option>

            {Object.entries(taskStatusLabels).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              )
            )}
          </select>

          <select
            name="priority"
            aria-label="Prioridad"
            defaultValue={priority}
            className={inputClass}
          >
            <option value="">Todas las prioridades</option>

            {Object.entries(taskPriorityLabels).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              )
            )}
          </select>

          <select
            name="type"
            aria-label="Tipo de tarea"
            defaultValue={type}
            className={inputClass}
          >
            <option value="">Todos los tipos</option>

            {Object.entries(taskTypeLabels).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              )
            )}
          </select>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryClass}>
              Filtrar
            </button>

            <Link href="/tareas" className={secondaryClass}>
              Limpiar
            </Link>
          </div>

          <label className="flex items-center gap-2 text-sm text-app-subtle">
            <input
              type="checkbox"
              name="overdue"
              value="yes"
              defaultChecked={overdueOnly}
              className="accent-app-control"
            />

            Solo tareas vencidas
          </label>
        </FilterForm>

        {result.error || casesResult.error ? (
          <p role="alert" className="p-6 text-sm text-danger-foreground">
            No se pudieron cargar las tareas.
          </p>
        ) : !tasks.length ? (
          <EmptyState
            title="No hay tareas"
            text="No se han encontrado tareas con los filtros seleccionados."
            href={newTaskHref}
            action="Nueva tarea"
          />
        ) : (
          <>
            <TableViewport label="Listado de tareas">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-app-background text-xs text-app-subtle">
                  <tr>
                    <th className="px-5 py-3">Tarea</th>
                    <th className="px-5 py-3">Expediente</th>
                    <th className="px-5 py-3">Vencimiento</th>
                    <th className="px-5 py-3">Prioridad</th>
                    <th className="px-5 py-3">Estado</th>
                    <th className="px-5 py-3">Acciones</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-app-border">
                  {tasks.map((task) => {
                    const linkedCase = casesById.get(task.case_id);

                    const overdue = isTaskOverdue(task, now);

                    const canModify = Boolean(
                      linkedCase &&
                      !linkedCase.archived_at &&
                      linkedCase.status !== "closed"
                    );

                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-app-background"
                      >
                        <td className="px-5 py-4">
                          <p className="min-w-40 break-words font-semibold">
                            {task.title}
                          </p>

                          {task.origin === "ai_confirmed" && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-success-surface px-2 py-1 text-xs font-medium text-app-accent">
                              <Sparkles size={12} aria-hidden="true" />
                              Creada con IA
                            </span>
                          )}

                          <p className="mt-1 text-xs text-app-subtle">
                            {taskTypeLabels[task.type]}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <Link
                            href={`/expedientes/${task.case_id}`}
                            className="font-medium text-app-accent hover:underline"
                          >
                            {linkedCase?.reference ?? "Ver expediente"}
                          </Link>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <p className={overdue ? "font-semibold tabular-nums text-danger-foreground" : "tabular-nums"}>
                            {task.due_date
                              ? formatTaskDate(task.due_date)
                              : "Sin fecha"}
                          </p>

                          {task.due_time && (
                            <p className="mt-1 text-xs text-app-subtle">
                              {task.due_time.slice(0, 5)}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <TaskPriorityBadge priority={task.priority} />
                        </td>

                        <td className="px-5 py-4">
                          <TaskStatusBadge
                            status={task.status}
                            overdue={overdue}
                          />
                        </td>

                        <td className="px-5 py-4">
                          {canModify ? (
                            <div className="flex items-start gap-2">
                              {isTaskOpen(task.status) && (
                                <Link
                                  href={`/tareas/${task.id}/editar`}
                                  aria-label={`Editar ${task.title}`}
                                  className="grid size-9 place-items-center rounded-lg border border-app-border text-app-accent hover:bg-success-surface"
                                >
                                  <Pencil size={16} />
                                </Link>
                              )}

                              <TaskStatusAction
                                key={`${task.id}-${task.version}`}
                                id={task.id}
                                status={task.status}
                                version={task.version}
                              />
                            </div>
                          ) : (
                            <span className="text-xs text-app-subtle">
                              Solo lectura
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableViewport>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border p-5">
              <p className="text-xs text-app-subtle">
                {result.count ?? 0} tareas · Página {page} de {totalPages}
              </p>

              <div className="flex gap-2">
                {page > 1 && (
                  <Link
                    href={pageHref(page - 1)}
                    className={secondaryClass}
                  >
                    <ChevronLeft size={16} />
                    Anterior
                  </Link>
                )}

                {page < totalPages && (
                  <Link
                    href={pageHref(page + 1)}
                    className={secondaryClass}
                  >
                    Siguiente
                    <ChevronRight size={16} />
                  </Link>
                )}
              </div>
            </footer>
          </>
        )}

        {!result.error && !tasks.length && page > 1 && (
          <div className="p-5">
            <Link href={pageHref(1)} className={secondaryClass}>
              Volver a la primera página
            </Link>
          </div>
        )}
      </section>
    </WorkspaceShell>
  );
}

export default function TasksPage(props: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content {...props} />
    </Suspense>
  );
}
