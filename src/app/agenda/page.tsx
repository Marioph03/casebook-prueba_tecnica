// Carga las actuaciones con fecha del despacho para el mes solicitado y los días contiguos que completa
// la cuadrícula. La URL permite cambiar de mes y compartir o volver a abrir la misma vista.

import { Suspense } from "react";
import Link from "next/link";

import {
  ListTodo,
  CalendarDays,
  AlertTriangle,
} from "lucide-react";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
  panelClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  getCurrentMonth,
  getCalendarDays,
  isValidMonth,
} from "@/lib/tasks/calendar";

import {
  getMadridToday,
  isTaskOpen,
  isTaskOverdue,
  type TaskListRow,
} from "@/lib/tasks/model";

import {
  CalendarView,
  type CalendarTask,
} from "./calendar-view";

interface Props {
  searchParams: Promise<{
    month?: string;
  }>;
}

// La consulta usa el intervalo del mes para evitar descargar actuaciones de otras fechas.
async function Content({ searchParams }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const params = await searchParams;

  const month = isValidMonth(params.month)
    ? params.month
    : getCurrentMonth();

  const now = new Date();
  const today = getMadridToday(now);

  // El intervalo incluye los días del mes anterior y siguiente que completan la cuadrícula.
  const days = getCalendarDays(month);

  const startDate = days[0].date;
  const endDate = days[days.length - 1].date;

  const { data, error, count } = await supabase
    .from("tasks")
    .select("*", { count: "exact" })
    .eq("org_id", workspace.orgId)
    .gte("due_date", startDate)
    .lte("due_date", endDate)
    .order("due_date", { ascending: true })
    .order("due_time", {
      ascending: true,
      nullsFirst: false,
    })
    .order("id", { ascending: true })
    .limit(1000);

  const tasks = (data ?? []) as TaskListRow[];

  // La agenda consulta las referencias de los expedientes en bloque, una vez que conoce qué tareas va a
  // mostrar.
  const caseIds = [
    ...new Set(tasks.map((task) => task.case_id)),
  ];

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

  const calendarTasks: CalendarTask[] =
    tasks.map((task) => {
      const linkedCase =
        casesById.get(task.case_id);

      return {
        ...task,

        caseReference:
          linkedCase?.reference ?? "Expediente",

        caseTitle:
          linkedCase?.title ?? "No disponible",

        canModify: Boolean(
          linkedCase &&
          !linkedCase.archived_at &&
          linkedCase.status !== "closed"
        ),
      };
    });

  const monthTasks = calendarTasks.filter(
    (task) => task.due_date?.startsWith(month)
  );

  const metrics = [
    {
      label: "Actuaciones del mes",
      value: monthTasks.length,
      icon: CalendarDays,
      color: "bg-success-surface text-success-foreground",
    },
    {
      label: "Pendientes y en curso",
      value: monthTasks.filter(
        (task) => isTaskOpen(task.status)
      ).length,
      icon: ListTodo,
      color: "bg-info-surface text-info-foreground",
    },
    {
      label: "Vencidas del mes",
      value: monthTasks.filter(
        (task) => isTaskOverdue(task, now)
      ).length,
      icon: AlertTriangle,
      color: "bg-danger-surface text-danger-foreground",
    },
  ];

  return (
    <WorkspaceShell workspace={workspace}>
      <Heading
        title="Agenda jurídica"
        description="Consulta las actuaciones, reuniones y fechas importantes de tu despacho."
      >
        <Link
          href="/tareas"
          className={secondaryClass}
        >
          <ListTodo size={18} />
          Ver tareas
        </Link>
      </Heading>

      {error || casesResult.error ? (
        <div
          role="alert"
          className="rounded-xl bg-danger-surface p-5 text-sm text-danger-foreground"
        >
          No se pudo cargar la agenda.
          Inténtalo de nuevo.
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2 sm:mb-6 sm:gap-4">
            {metrics.map((metric) => (
              <section
                key={metric.label}
                className={panelClass + " min-w-0 p-2.5 sm:p-5"}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs leading-4 text-app-subtle sm:text-sm">
                    {metric.label}
                  </p>

                  <div
                    className={
                      "hidden size-10 shrink-0 place-items-center rounded-lg sm:grid " +
                      metric.color
                    }
                  >
                    <metric.icon size={21} />
                  </div>
                </div>

                <p className="mt-2 text-xl font-semibold tabular-nums sm:mt-3 sm:text-3xl">
                  {metric.value}
                </p>
              </section>
            ))}
          </div>

          {(count ?? 0) > tasks.length && (
            <p
              role="alert"
              className="mb-5 rounded-lg bg-warning-surface p-4 text-sm text-warning-foreground"
            >
              La agenda ha alcanzado su límite de
              visualización. Los indicadores y el
              calendario pueden mostrar datos parciales.
              Consulta el listado de tareas.
            </p>
          )}

          <CalendarView
            key={month}
            month={month}
            today={today}
            tasks={calendarTasks}
            renderedAt={now.toISOString()}
          />
        </>
      )}
    </WorkspaceShell>
  );
}

export default function AgendaPage(props: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content {...props} />
    </Suspense>
  );
}