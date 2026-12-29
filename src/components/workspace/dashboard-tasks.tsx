import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { WorkspaceContext } from "@/lib/auth/workspace";
import { attentionGroup, dashboardSchedule } from "@/lib/dashboard/schedule";
import type { CaseStatus } from "@/lib/cases/model";
import { formatTaskDate, type TaskListRow } from "@/lib/tasks/model";
import { TaskPriorityBadge, TaskStatusBadge } from "./task-badges";
import { panelClass } from "./ui";

type DashboardTask = Pick<TaskListRow, "id" | "case_id" | "title" | "status" | "priority" | "due_date" | "due_time"> & {
  case: { title: string; reference: string; status: CaseStatus; archived_at: string | null } | null;
};

const meetingDay = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const panelHeader = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-app-border px-4 py-3.5";
const textLink = "inline-flex items-center gap-1 rounded-sm text-sm font-medium text-app-accent hover:underline";

function CaseLink({ task }: { task: DashboardTask }) {
  if (!task.case) return <span className="text-app-subtle">Expediente no disponible</span>;

  return (
    <Link href={`/expedientes/${task.case_id}`} className="rounded-sm text-app-secondary hover:text-app-accent hover:underline">
      {task.case.reference} <span aria-hidden="true">·</span> {task.case.title}
    </Link>
  );
}

function AttentionRow({ task, overdue }: { task: DashboardTask; overdue: boolean }) {
  const canEdit = task.case && !task.case.archived_at && task.case.status !== "closed";
  const href = canEdit ? `/tareas/${task.id}/editar` : task.case ? `/expedientes/${task.case_id}` : null;

  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-sm font-medium break-words">
          {href ? <Link href={href} className="rounded-sm hover:text-app-accent hover:underline">{task.title}</Link> : task.title}
        </p>
        <p className="mt-1 text-xs leading-5 break-words"><CaseLink task={task} /></p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {task.due_date && (
          <time
            dateTime={task.due_time ? `${task.due_date}T${task.due_time}` : task.due_date}
            className={`text-xs tabular-nums ${overdue ? "text-danger-foreground" : "text-app-subtle"}`}
          >
            {formatTaskDate(task.due_date)}
            {task.due_time && ` · ${task.due_time.slice(0, 5)}`}
          </time>
        )}
        <TaskPriorityBadge priority={task.priority} />
        <TaskStatusBadge status={task.status} />
      </div>
    </li>
  );
}

function MeetingRow({ task }: { task: DashboardTask }) {
  if (!task.due_date) return null;

  return (
    <li className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-3 px-4 py-3.5">
      <time dateTime={task.due_time ? `${task.due_date}T${task.due_time}` : task.due_date} className="border-r border-app-border text-sm leading-5 tabular-nums">
        <span className="block font-medium">{meetingDay.format(new Date(task.due_date))}</span>
        <span className="block text-xs text-app-subtle">{task.due_time?.slice(0, 5) ?? "Sin hora"}</span>
      </time>
      <div className="min-w-0 break-words">
        <p className="text-sm font-medium">{task.title}</p>
        <p className="mt-1 text-xs leading-5"><CaseLink task={task} /></p>
      </div>
    </li>
  );
}

// El panel distingue un contador que no se pudo cargar de un cero confirmado por la consulta.
function countOf(result: { error: unknown; count: number | null }): number | null {
  return result.error ? null : result.count;
}

export async function DashboardTasks({ supabase, workspace, now }: WorkspaceContext & { now: Date }) {
  const { today, lastDay, overdueFilter, remainingToday, upcomingFilter } = dashboardSchedule(now);
  const orgId = workspace.orgId;
  const openStatuses = ["pending", "in_progress"];
  const taskFields = "id, case_id, title, status, priority, due_date, due_time, case:cases(title, reference, status, archived_at)";

  // Las consultas comparten el ámbito y el orden, pero cada bloque pide únicamente las filas
  // que caben en su resumen.
  const datedTasks = (withCount = false) => supabase
    .from("tasks")
    .select(taskFields, withCount ? { count: "exact" } : undefined)
    .eq("org_id", orgId)
    .in("status", openStatuses)
    .order("due_date")
    .order("due_time", { nullsFirst: false })
    .order("id");

  // Las consultas de los indicadores piden el total exacto, aunque solo se muestren unas pocas filas.
  // Así cada indicador puede informar de su resultado aunque falle otro bloque.
  const [activeCases, openTasks, overdue, dueToday, upcoming, meetings] = await Promise.all([
    supabase.from("cases").select("id", { head: true, count: "exact" })
      .eq("org_id", orgId).is("archived_at", null).neq("status", "closed"),
    supabase.from("tasks").select("id", { head: true, count: "exact" })
      .eq("org_id", orgId).in("status", openStatuses),
    datedTasks(true).or(overdueFilter).limit(4).overrideTypes<DashboardTask[], { merge: false }>(),
    datedTasks().neq("type", "meeting").eq("due_date", today).or(remainingToday).limit(4)
      .overrideTypes<DashboardTask[], { merge: false }>(),
    datedTasks().neq("type", "meeting").gt("due_date", today).lte("due_date", lastDay).limit(3)
      .overrideTypes<DashboardTask[], { merge: false }>(),
    datedTasks(true).eq("type", "meeting").or(upcomingFilter).lte("due_date", lastDay).limit(5)
      .overrideTypes<DashboardTask[], { merge: false }>(),
  ]);

  // Los tramos son excluyentes. Si una tarea cambia entre dos lecturas, conserva solo la primera copia.
  const seen = new Set<string>();
  const groups: Record<"overdue" | "today" | "upcoming", DashboardTask[]> = { overdue: [], today: [], upcoming: [] };
  for (const result of [overdue, dueToday, upcoming]) {
    for (const task of result.error ? [] : result.data ?? []) {
      const group = attentionGroup(task, now);
      if (!group || seen.has(task.id)) continue;
      seen.add(task.id);
      groups[group].push(task);
    }
  }

  const attentionSections = [
    { title: "Atrasadas", tasks: groups.overdue, overdue: true },
    { title: "Vencen hoy", tasks: groups.today, overdue: false },
    { title: "Próximos días", tasks: groups.upcoming, overdue: false },
  ].filter(({ tasks }) => tasks.length > 0);
  const attentionError = overdue.error || dueToday.error || upcoming.error;
  const meetingRows = (meetings.error ? [] : meetings.data ?? []).filter(({ id }) => !seen.has(id));
  const metrics = [
    { label: "Expedientes activos", href: "/expedientes", value: countOf(activeCases) },
    { label: "Tareas pendientes o en curso", href: "/tareas", value: countOf(openTasks) },
    { label: "Tareas atrasadas", href: "/tareas?overdue=yes", value: countOf(overdue), warning: (overdue.count ?? 0) > 0 },
    { label: "Reuniones en 7 días", href: "/agenda", value: countOf(meetings) },
  ];

  return (
    <div className="space-y-5">
      <section aria-label="Indicadores operativos" className={panelClass}>
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {metrics.map(({ label, href, value, warning }, index) => (
            <div key={href} className={`relative min-w-0 border-app-border px-4 py-3 hover:bg-app-muted ${index % 2 ? "border-l" : ""} ${index >= 2 ? "border-t lg:border-t-0" : ""} ${index === 2 ? "lg:border-l" : ""}`}>
              <dt className="text-xs leading-5 text-app-subtle">
                <Link href={href} className="rounded-md after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-app-control">
                  {label}
                </Link>
              </dt>
              <dd className={`mt-0.5 text-2xl font-semibold leading-8 tabular-nums ${warning ? "text-danger-foreground" : ""}`}>
                {value ?? <span aria-label="Dato no disponible">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section aria-labelledby="attention-heading" className={panelClass}>
          <header className={panelHeader}>
            <h2 id="attention-heading" className="font-semibold">Requiere atención</h2>
            <Link href="/tareas" className={textLink}>Ver tareas <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </header>
          {attentionError && <p role="alert" className="px-4 py-3 text-sm text-danger-foreground">No se pudieron cargar todas las actuaciones.</p>}
          {!attentionError && !attentionSections.length && <p className="px-4 py-5 text-sm text-app-subtle">No hay actuaciones atrasadas ni con vencimiento en los próximos siete días.</p>}
          {attentionSections.map(({ title, tasks, overdue }) => (
            <section key={title} className="border-b border-app-border last:border-b-0">
              <h3 className={`border-b border-app-border bg-app-muted px-4 py-2 text-xs font-medium ${overdue ? "text-danger-foreground" : "text-app-secondary"}`}>{title}</h3>
              <ul className="divide-y divide-app-border">
                {tasks.map((task) => <AttentionRow key={task.id} task={task} overdue={overdue} />)}
              </ul>
            </section>
          ))}
        </section>

        <section aria-labelledby="meetings-heading" className={panelClass}>
          <header className={panelHeader}>
            <h2 id="meetings-heading" className="font-semibold">Próximas reuniones</h2>
            <Link href="/agenda" className={textLink}>Ver agenda <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </header>
          {meetings.error ? (
            <p role="alert" className="px-4 py-3 text-sm text-danger-foreground">No se pudieron cargar las reuniones.</p>
          ) : meetingRows.length ? (
            <ul className="divide-y divide-app-border">{meetingRows.map((task) => <MeetingRow key={task.id} task={task} />)}</ul>
          ) : (
            <p className="px-4 py-5 text-sm text-app-subtle">No hay reuniones previstas en los próximos siete días.</p>
          )}
        </section>
      </div>
    </div>
  );
}
