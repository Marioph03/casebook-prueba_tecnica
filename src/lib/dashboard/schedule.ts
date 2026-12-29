// El panel calcula el saludo y sus tramos de vencimiento con la hora de Madrid.
import { getMadridTime, getMadridToday, isTaskOpen, isTaskOverdue, type TaskListRow } from "@/lib/tasks/model";

const dateLabel = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "full",
  timeZone: "Europe/Madrid",
});

export function dashboardSchedule(now: Date) {
  const today = getMadridToday(now);
  const time = getMadridTime(now);
  const hour = Number(time.slice(0, 2));
  // La ventana incluye hoy y los seis días siguientes. Se suman días sobre una fecha UTC para que
  // los cambios de hora en Madrid no desplacen la fecha final.
  const lastDay = new Date(`${today}T12:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 6);

  // Las consultas de hoy y las vencidas cortan en el mismo segundo.
  const remainingToday = `due_time.is.null,due_time.gte.${time}`;

  return {
    today,
    dateLabel: dateLabel.format(now),
    lastDay: lastDay.toISOString().slice(0, 10),
    greeting: hour >= 6 && hour < 12 ? "Buenos días" : hour >= 12 && hour < 20 ? "Buenas tardes" : "Buenas noches",
    overdueFilter: `due_date.lt.${today},and(due_date.eq.${today},due_time.lt.${time})`,
    remainingToday,
    upcomingFilter: `due_date.gt.${today},and(due_date.eq.${today},due_time.is.null),and(due_date.eq.${today},due_time.gte.${time})`,
  };
}

// La clasificación usa las mismas reglas que el listado de tareas y deja fuera las actuaciones
// finalizadas y las que no tienen fecha.
export function attentionGroup(
  task: Pick<TaskListRow, "due_date" | "due_time" | "status">,
  now: Date
): "overdue" | "today" | "upcoming" | null {
  if (!task.due_date || !isTaskOpen(task.status)) return null;
  if (isTaskOverdue(task, now)) return "overdue";
  return task.due_date === getMadridToday(now) ? "today" : "upcoming";
}
