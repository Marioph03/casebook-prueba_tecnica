// Prepara el resumen de tareas del panel de inicio. Separa próximas actuaciones, vencimientos y
// reuniones para que el despacho pueda revisarlos rápidamente.

import Link from "next/link";

import {
  Clock,
  ListTodo,
  AlertTriangle,
  UsersRound,
  CalendarDays,
  ArrowRight,
} from "lucide-react";

import { requireWorkspace } from "@/lib/auth/workspace";

import {
  getMadridToday,
  type TaskListRow,
} from "@/lib/tasks/model";

import {
  TaskSummaryList,
  type SummaryTask,
} from "./task-summary-list";

import {
  panelClass,
  secondaryClass,
} from "./ui";

export async function DashboardTasks() {
  const { supabase, workspace } =
    await requireWorkspace();

  const now = new Date();

  const today = getMadridToday(now);

  const currentTime = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Europe/Madrid",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }
  ).format(now);

  const endDate = new Date(
    `${today}T12:00:00Z`
  );

  endDate.setUTCDate(
    endDate.getUTCDate() + 6
  );

  const nextSevenDays =
    endDate.toISOString().slice(0, 10);

  const overdueFilter =
    `due_date.lt.${today},and(due_date.eq.${today},due_time.lt.${currentTime})`;

  const upcomingFilter =
    `due_date.gt.${today},and(due_date.eq.${today},due_time.is.null),and(due_date.eq.${today},due_time.gte.${currentTime})`;

  const countQuery = () =>
    supabase
      .from("tasks")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("org_id", workspace.orgId);

  const openTasksQuery = () =>
    supabase
      .from("tasks")
      .select("*")
      .eq("org_id", workspace.orgId)
      .in("status", [
        "pending",
        "in_progress",
      ]);

  const [
    pendingResult,
    inProgressResult,
    overdueCountResult,
    meetingCountResult,
    upcomingResult,
    overdueResult,
    meetingsResult,
  ] = await Promise.all([
    countQuery()
      .eq("status", "pending"),

    countQuery()
      .eq("status", "in_progress"),

    countQuery()
      .in("status", [
        "pending",
        "in_progress",
      ])
      .or(overdueFilter),

    countQuery()
      .in("status", [
        "pending",
        "in_progress",
      ])
      .eq("type", "meeting")
      .or(upcomingFilter)
      .lte("due_date", nextSevenDays),

    openTasksQuery()
      .or(upcomingFilter)
      .order("due_date", {
        ascending: true,
      })
      .order("due_time", {
        ascending: true,
        nullsFirst: false,
      })
      .order("id", { ascending: true })
      .limit(5),

    openTasksQuery()
      .or(overdueFilter)
      .order("due_date", {
        ascending: true,
      })
      .order("due_time", {
        ascending: true,
        nullsFirst: false,
      })
      .order("id", { ascending: true })
      .limit(5),

    openTasksQuery()
      .eq("type", "meeting")
      .or(upcomingFilter)
      .lte("due_date", nextSevenDays)
      .order("due_date", {
        ascending: true,
      })
      .order("due_time", {
        ascending: true,
        nullsFirst: false,
      })
      .order("id", { ascending: true })
      .limit(5),
  ]);

  const upcomingTasks =
    (upcomingResult.data ?? []) as TaskListRow[];

  const overdueTasks =
    (overdueResult.data ?? []) as TaskListRow[];

  const meetingTasks =
    (meetingsResult.data ?? []) as TaskListRow[];

  const caseIds = [
    ...new Set(
      [
        ...upcomingTasks,
        ...overdueTasks,
        ...meetingTasks,
      ].map((task) => task.case_id)
    ),
  ];

  const casesResult = caseIds.length
    ? await supabase
        .from("cases")
        .select(
          "id, reference, status, archived_at"
        )
        .eq("org_id", workspace.orgId)
        .in("id", caseIds)
    : { data: [], error: null };

  const casesById = new Map(
    (casesResult.data ?? []).map(
      (item) => [item.id, item]
    )
  );

  // Relaciona cada tarea con la información breve de su expediente antes de entregarla a las listas del
  // panel.
  function enrichTasks(
    tasks: TaskListRow[]
  ): SummaryTask[] {
    return tasks.map((task) => {
      const linkedCase =
        casesById.get(task.case_id);

      return {
        ...task,

        caseReference:
          linkedCase?.reference,

        canModify: Boolean(
          linkedCase &&
          !linkedCase.archived_at &&
          linkedCase.status !== "closed"
        ),
      };
    });
  }

  const metrics = [
    {
      label: "Tareas pendientes",
      value: pendingResult.error
        ? "—"
        : pendingResult.count ?? 0,
      icon: ListTodo,
      color: "bg-app-muted text-app-secondary",
      href: "/tareas?status=pending",
    },
    {
      label: "Tareas en curso",
      value: inProgressResult.error
        ? "—"
        : inProgressResult.count ?? 0,
      icon: Clock,
      color: "bg-info-surface text-info-foreground",
      href: "/tareas?status=in_progress",
    },
    {
      label: "Tareas vencidas",
      value: overdueCountResult.error
        ? "—"
        : overdueCountResult.count ?? 0,
      icon: AlertTriangle,
      color: "bg-danger-surface text-danger-foreground",
      href: "/tareas?overdue=yes",
    },
    {
      label: "Reuniones próximos 7 días",
      value: meetingCountResult.error
        ? "—"
        : meetingCountResult.count ?? 0,
      icon: UsersRound,
      color: "bg-success-surface text-success-foreground",
      href: "/agenda",
    },
  ];

  const panels = [
    {
      title: "Próximos vencimientos",
      description: "Actuaciones pendientes de realizar",
      icon: CalendarDays,
      tasks: enrichTasks(upcomingTasks),
      error: upcomingResult.error,
      empty: "No hay próximos vencimientos.",
      href: "/agenda",
      action: "Ver agenda",
    },
    {
      title: "Tareas vencidas",
      description: "Actuaciones que requieren atención",
      icon: AlertTriangle,
      tasks: enrichTasks(overdueTasks),
      error: overdueResult.error,
      empty: "No tienes tareas vencidas.",
      href: "/tareas?overdue=yes",
      action: "Ver tareas vencidas",
    },
    {
      title: "Próximas reuniones",
      description: "Reuniones de los próximos siete días",
      icon: UsersRound,
      tasks: enrichTasks(meetingTasks),
      error: meetingsResult.error,
      empty: "No hay reuniones programadas.",
      href: "/agenda",
      action: "Ver agenda",
    },
  ];

  return (
    <section className="mt-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            Planificación jurídica
          </h2>

          <p className="mt-1 text-sm text-app-subtle">
            Controla tus actuaciones y próximos vencimientos.
          </p>
        </div>

        <Link
          href="/agenda"
          className={secondaryClass}
        >
          <CalendarDays size={17} />
          Abrir agenda
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Link
            key={metric.label}
            href={metric.href}
            className={
              panelClass +
              " p-5 transition-shadow hover:shadow-sm"
            }
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-app-subtle">
                {metric.label}
              </p>

              <div
                className={
                  "grid size-10 shrink-0 place-items-center rounded-lg " +
                  metric.color
                }
              >
                <metric.icon size={21} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-semibold">
              {metric.value}
            </p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {panels.map((panel) => (
          <section
            key={panel.title}
            className={panelClass + " overflow-hidden"}
          >
            <header className="border-b border-app-border p-5">
              <div className="flex items-center gap-2">
                <panel.icon
                  size={20}
                  className="text-app-accent"
                />

                <h3 className="font-semibold">
                  {panel.title}
                </h3>
              </div>

              <p className="mt-1 text-xs text-app-subtle">
                {panel.description}
              </p>
            </header>

            {panel.error || casesResult.error ? (
              <p
                role="alert"
                className="p-5 text-sm text-danger-foreground"
              >
                No se pudieron cargar las actuaciones.
              </p>
            ) : (
              <TaskSummaryList
                tasks={panel.tasks}
                showCase
                renderedAt={now.toISOString()}
                emptyMessage={panel.empty}
              />
            )}

            <footer className="border-t border-app-border p-4">
              <Link
                href={panel.href}
                className="inline-flex items-center gap-2 text-sm font-medium text-app-accent hover:underline"
              >
                {panel.action}
                <ArrowRight size={16} />
              </Link>
            </footer>
          </section>
        ))}
      </div>
    </section>
  );
}