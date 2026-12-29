// Renderiza listas breves de actuaciones para el panel. Cada elemento muestra su tipo, fecha y
// expediente cuando esos datos están disponibles.

import Link from "next/link";

import {
  CalendarClock,
  ListTodo,
  UsersRound,
  Flag,
  Pencil,
} from "lucide-react";

import {
  formatTaskDate,
  isTaskOverdue,
  isTaskOpen,
  taskTypeLabels,
  type TaskListRow,
} from "@/lib/tasks/model";

import {
  TaskStatusBadge,
  TaskPriorityBadge,
} from "./task-badges";

export interface SummaryTask extends TaskListRow {
  caseReference?: string;
  canModify: boolean;
}

interface Props {
  tasks: SummaryTask[];
  showCase?: boolean;
  emptyMessage?: string;
  renderedAt: string;
}

const typeIcons = {
  task: ListTodo,
  meeting: UsersRound,
  important_date: Flag,
};

export function TaskSummaryList({
  tasks,
  showCase = false,
  emptyMessage = "No hay tareas registradas.",
  renderedAt,
}: Props) {
  // El resumen recibe la hora de renderizado para aplicar el mismo criterio de vencimiento que
  // la pantalla que lo contiene.
  const now = new Date(renderedAt);

  if (!tasks.length) {
    return (
      <div className="flex flex-col items-center p-8 text-center">
        <CalendarClock
          size={32}
          className="mb-3 text-app-subtle"
        />

        <p className="text-sm text-app-subtle">
          {emptyMessage}
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-app-border">
      {tasks.map((task) => {
        const Icon = typeIcons[task.type];

        const overdue = isTaskOverdue(task, now);

        return (
          <article
            key={task.id}
            className="flex flex-wrap items-center gap-3 p-4"
          >
            <div
              className={
                "grid size-10 shrink-0 place-items-center rounded-lg " +
                (overdue
                  ? "bg-danger-surface text-danger-foreground"
                  : "bg-success-surface text-app-accent")
              }
            >
              <Icon size={20} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">
                {task.title}
              </p>

              <p className="mt-1 text-xs text-app-subtle">
                {taskTypeLabels[task.type]}
                {" · "}
                {task.due_date
                  ? formatTaskDate(task.due_date)
                  : "Sin fecha"}

                {task.due_time &&
                  ` · ${task.due_time.slice(0, 5)}`}
              </p>

              {showCase && (
                <Link
                  href={`/expedientes/${task.case_id}`}
                  className="mt-1 inline-block text-xs font-medium text-app-accent hover:underline"
                >
                  {task.caseReference ?? "Ver expediente"}
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <TaskPriorityBadge
                priority={task.priority}
              />

              <TaskStatusBadge
                status={task.status}
                overdue={overdue}
              />
            </div>

            {task.canModify && isTaskOpen(task.status) && (
              <Link
                href={`/tareas/${task.id}/editar`}
                aria-label={`Editar ${task.title}`}
                className="grid size-9 place-items-center rounded-lg border border-app-border text-app-accent hover:bg-success-surface"
              >
                <Pencil size={16} />
              </Link>
            )}
          </article>
        );
      })}
    </div>
  );
}