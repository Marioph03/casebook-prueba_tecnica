// Dibuja el calendario mensual en el navegador. Cada día reúne las actuaciones que vencen en esa fecha
// y ofrece acceso al expediente o a una nueva tarea.

"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  CalendarClock,
  Plus,
  ListTodo,
  UsersRound,
  Flag,
  ArrowRight,
} from "lucide-react";

import {
  getCalendarDays,
  getMonthLabel,
  shiftMonth,
  formatCalendarDay,
  weekDays,
} from "@/lib/tasks/calendar";

import {
  isTaskOverdue,
  taskTypeLabels,
  type TaskListRow,
} from "@/lib/tasks/model";

import {
  TaskStatusBadge,
  TaskPriorityBadge,
} from "@/components/workspace/task-badges";

import {
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

export interface CalendarTask extends TaskListRow {
  caseReference: string;
  caseTitle: string;
  canModify: boolean;
}

interface Props {
  month: string;
  today: string;
  tasks: CalendarTask[];
  renderedAt: string;
}

const typeStyles = {
  task: "bg-success-surface text-success-foreground",
  meeting: "bg-info-surface text-info-foreground",
  important_date: "bg-warning-surface text-warning-foreground",
};

const typeIcons = {
  task: ListTodo,
  meeting: UsersRound,
  important_date: Flag,
};

export function CalendarView({
  month,
  today,
  tasks,
  renderedAt,
}: Props) {
  // Al abrir el mes actual se selecciona hoy. En otro mes se empieza por su primer día.
  const [selectedDate, setSelectedDate] =
    useState(
      today.startsWith(month)
        ? today
        : `${month}-01`
    );

  const days = getCalendarDays(month);

  // La agenda usa el instante del servidor para que el estado de vencimiento sea el mismo durante
  // el renderizado inicial y al activar sus controles en el navegador.
  const now = new Date(renderedAt);

  // Cada actuación con fecha se asigna a una casilla. El calendario y el panel del día consultan
  // el mismo conjunto de datos.
  const tasksByDate = new Map<
    string,
    CalendarTask[]
  >();

  for (const task of tasks) {
    if (!task.due_date) continue;

    const current =
      tasksByDate.get(task.due_date) ?? [];

    current.push(task);

    tasksByDate.set(task.due_date, current);
  }

  const selectedTasks =
    tasksByDate.get(selectedDate) ?? [];

  // El enlace guarda el mes en la URL para que el navegador pueda volver a esta misma vista.
  function monthHref(value: string) {
    return `/agenda?month=${value}`;
  }

  // El color distingue los tipos de actuación y resalta las que necesitan atención según su estado.
  function eventClass(task: CalendarTask) {
    if (task.status === "cancelled") {
      return "bg-app-muted text-app-subtle line-through";
    }

    if (task.status === "completed") {
      return "bg-app-muted text-app-subtle";
    }

    if (isTaskOverdue(task, now)) {
      return "bg-danger-surface text-danger-foreground";
    }

    return typeStyles[task.type];
  }

  return (
    <div className="space-y-6">
      <section className={panelClass + " overflow-hidden"}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border p-3 sm:p-5">
          <div className="flex items-center gap-3">
            <CalendarDays
              size={22}
              className="hidden text-app-accent min-[400px]:block"
              aria-hidden="true"
            />

            <h2 className="text-lg font-semibold">
              {getMonthLabel(month)}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {month > "2000-01" && (
              <Link
                href={monthHref(shiftMonth(month, -1))}
                className={secondaryClass}
                aria-label="Mes anterior"
              >
                <ChevronLeft size={18} />
              </Link>
            )}

            <Link
              href={monthHref(today.slice(0, 7))}
              onClick={() => setSelectedDate(today)}
              className={secondaryClass}
            >
              Hoy
            </Link>

            {month < "2099-12" && (
              <Link
                href={monthHref(shiftMonth(month, 1))}
                className={secondaryClass}
                aria-label="Mes siguiente"
              >
                <ChevronRight size={18} />
              </Link>
            )}
          </div>
        </header>

        <div>
          <div>
            <div className="grid grid-cols-7 border-b border-app-border bg-app-background">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="py-3 text-center text-xs font-medium text-app-subtle"
                >
                  <span className="sm:hidden" aria-label={day}>{day === "Mié" ? "X" : day.slice(0, 1)}</span>
                  <span className="hidden sm:inline">{day}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {days.map((day) => {
                const dayTasks =
                  tasksByDate.get(day.date) ?? [];

                const selected =
                  day.date === selectedDate;

                const isToday =
                  day.date === today;

                return (
                  <button
                    key={day.date}
                    type="button"
                    aria-pressed={selected}
                    aria-current={isToday ? "date" : undefined}
                    aria-controls="agenda-dia"
                    aria-label={`${formatCalendarDay(day.date)}, ${dayTasks.length} actuaciones`}
                    onClick={() => setSelectedDate(day.date)}
                    className={
                      "flex min-h-12 min-w-0 flex-col items-center border-b border-r border-app-border p-1 text-left transition-colors focus-visible:z-10 sm:min-h-32 sm:items-stretch sm:p-2 " +
                      (
                        selected
                          ? "bg-success-surface ring-2 ring-inset ring-app-accent"
                          : day.currentMonth
                            ? "bg-app-surface hover:bg-app-background"
                            : "bg-app-muted text-app-subtle"
                      )
                    }
                  >
                    <div className="flex w-full flex-col items-center justify-between sm:mb-2 sm:flex-row">
                      <span
                        className={
                          "grid size-7 place-items-center rounded-full text-sm " +
                          (
                            isToday
                              ? "bg-brand-action font-semibold text-brand-foreground"
                              : "font-medium"
                          )
                        }
                      >
                        {day.day}
                      </span>

                      {dayTasks.length > 0 && (
                        <span className="text-xs text-app-subtle">
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    <div className="hidden space-y-1 sm:block">
                      {dayTasks.slice(0, 3).map((task) => (
                        <div
                          key={task.id}
                          title={task.title}
                          className={
                            "truncate rounded px-2 py-1 text-[11px] font-medium " +
                            eventClass(task)
                          }
                        >
                          {task.due_time && (
                            <span className="mr-1">
                              {task.due_time.slice(0, 5)}
                            </span>
                          )}

                          {task.title}
                        </div>
                      ))}

                      {dayTasks.length > 3 && (
                        <p className="px-1 text-xs font-medium text-app-subtle">
                          +{dayTasks.length - 3} más
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="hidden flex-wrap gap-4 p-4 text-xs text-app-subtle sm:flex">
          {[
            ["bg-emerald-600", "Tarea"],
            ["bg-blue-600", "Reunión"],
            ["bg-amber-500", "Fecha importante"],
            ["bg-red-600", "Vencida"],
            ["bg-neutral-400", "Finalizada"],
          ].map(([color, label]) => (
            <div
              key={label}
              className="flex items-center gap-2"
            >
              <span
                className={`size-2.5 rounded-full ${color}`}
              />

              {label}
            </div>
          ))}
        </footer>
      </section>

      <section id="agenda-dia" className={panelClass + " overflow-hidden"}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-app-border p-4 sm:p-5">
          <div aria-live="polite">
            <h2 className="text-lg font-semibold first-letter:uppercase">
              {formatCalendarDay(selectedDate)}
            </h2>

            <p className="mt-1 text-xs text-app-subtle">
              {selectedTasks.length} actuaciones programadas
            </p>
          </div>

          <Link
            href={`/tareas/nueva?date=${selectedDate}`}
            className={primaryClass}
          >
            <Plus size={17} />
            Nueva actuación
          </Link>
        </header>

        {selectedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <CalendarClock
              size={40}
              className="mb-4 text-app-subtle"
            />

            <h3 className="font-medium">
              Día sin actuaciones
            </h3>

            <p className="mt-2 text-sm text-app-subtle">
              No hay tareas ni reuniones programadas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-app-border">
            {selectedTasks.map((task) => {
              const Icon = typeIcons[task.type];

              return (
                <article
                  key={task.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-4 sm:p-5"
                >
                  <div
                    className={
                      "grid size-9 shrink-0 place-items-center rounded-lg sm:size-12 " +
                      eventClass(task)
                    }
                  >
                    <Icon size={20} aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">
                      {task.title}
                    </p>

                    <p className="mt-1 text-xs text-app-subtle">
                      {taskTypeLabels[task.type]}
                      {" · "}
                      {task.due_time
                        ? task.due_time.slice(0, 5)
                        : "Sin hora"}
                    </p>

                    <Link
                      href={`/expedientes/${task.case_id}`}
                      className="mt-2 inline-block text-xs font-medium text-app-accent hover:underline"
                    >
                      {task.caseReference} — {task.caseTitle}
                    </Link>
                  </div>

                  <div className="col-start-2 flex flex-wrap items-center gap-2">
                    <TaskPriorityBadge
                      priority={task.priority}
                    />

                    <TaskStatusBadge
                      status={task.status}
                      overdue={isTaskOverdue(task, now)}
                    />
                  </div>

                  {task.canModify &&
                    ["pending", "in_progress"].includes(task.status) && (
                      <Link
                        href={`/tareas/${task.id}/editar`}
                        className={secondaryClass + " col-start-2 justify-self-start"}
                      >
                        Editar
                        <ArrowRight size={16} />
                      </Link>
                    )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}