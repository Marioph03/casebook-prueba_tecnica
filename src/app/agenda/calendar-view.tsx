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
  task: "bg-emerald-50 text-emerald-800",
  meeting: "bg-blue-50 text-blue-800",
  important_date: "bg-amber-50 text-amber-800",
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
  const [selectedDate, setSelectedDate] =
    useState(
      today.startsWith(month)
        ? today
        : `${month}-01`
    );

  const days = getCalendarDays(month);

  const now = new Date(renderedAt);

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

  function monthHref(value: string) {
    return `/agenda?month=${value}`;
  }

  function eventClass(task: CalendarTask) {
    if (task.status === "cancelled") {
      return "bg-neutral-100 text-neutral-500 line-through";
    }

    if (task.status === "completed") {
      return "bg-neutral-100 text-neutral-600";
    }

    if (isTaskOverdue(task, now)) {
      return "bg-red-50 text-red-700";
    }

    return typeStyles[task.type];
  }

  return (
    <div className="space-y-6">
      <section className={panelClass + " overflow-hidden"}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e0e6df] p-5">
          <div className="flex items-center gap-3">
            <CalendarDays
              size={24}
              className="text-[#20563e]"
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

        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-b border-[#e0e6df] bg-[#f7f8f5]">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="py-3 text-center text-xs font-medium text-[#63756b]"
                >
                  {day}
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
                    aria-label={`${formatCalendarDay(day.date)}, ${dayTasks.length} actuaciones`}
                    onClick={() => setSelectedDate(day.date)}
                    className={
                      "min-h-32 min-w-0 border-b border-r border-[#e0e6df] p-2 text-left align-top transition-colors " +
                      (
                        selected
                          ? "bg-emerald-50 ring-2 ring-inset ring-[#20563e]"
                          : day.currentMonth
                            ? "bg-white hover:bg-[#f7f8f5]"
                            : "bg-neutral-50 text-neutral-400"
                      )
                    }
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className={
                          "grid size-7 place-items-center rounded-full text-sm " +
                          (
                            isToday
                              ? "bg-[#20563e] font-semibold text-white"
                              : "font-medium"
                          )
                        }
                      >
                        {day.day}
                      </span>

                      {dayTasks.length > 0 && (
                        <span className="text-xs text-[#63756b]">
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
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
                        <p className="px-1 text-xs font-medium text-[#63756b]">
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

        <footer className="flex flex-wrap gap-5 p-4 text-xs text-[#63756b]">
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

      <section className={panelClass + " overflow-hidden"}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e0e6df] p-5">
          <div>
            <h2 className="font-semibold capitalize">
              {formatCalendarDay(selectedDate)}
            </h2>

            <p className="mt-1 text-xs text-[#63756b]">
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
              className="mb-4 text-[#63756b]"
            />

            <h3 className="font-medium">
              Día sin actuaciones
            </h3>

            <p className="mt-2 text-sm text-[#63756b]">
              No hay tareas ni reuniones programadas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e0e6df]">
            {selectedTasks.map((task) => {
              const Icon = typeIcons[task.type];

              return (
                <article
                  key={task.id}
                  className="flex flex-wrap items-center gap-4 p-5"
                >
                  <div
                    className={
                      "grid size-12 shrink-0 place-items-center rounded-xl " +
                      eventClass(task)
                    }
                  >
                    <Icon size={23} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {task.title}
                    </p>

                    <p className="mt-1 text-xs text-[#63756b]">
                      {taskTypeLabels[task.type]}
                      {" · "}
                      {task.due_time
                        ? task.due_time.slice(0, 5)
                        : "Sin hora"}
                    </p>

                    <Link
                      href={`/expedientes/${task.case_id}`}
                      className="mt-2 inline-block text-xs font-medium text-[#20563e] hover:underline"
                    >
                      {task.caseReference} — {task.caseTitle}
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                        className={secondaryClass}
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