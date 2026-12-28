// Reúne los tipos, etiquetas y reglas de tiempo de las actuaciones. Usa la zona de Madrid para decidir
// cuándo una tarea está vencida.

export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";

export const taskStatusLabels: Record<TaskStatus, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
};

export const taskPriorityLabels = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
} as const;

export const taskTypeLabels = {
  task: "Tarea",
  meeting: "Reunión",
  important_date: "Fecha importante",
} as const;

export type TaskPriority = keyof typeof taskPriorityLabels;
export type TaskType = keyof typeof taskTypeLabels;

export interface TaskCaseOption {
  id: string;
  reference: string;
  title: string;
}

export interface TaskListRow {
  id: string;
  case_id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  type: TaskType;
  due_date: string | null;
  due_time: string | null;
  version: number;
  origin: "human" | "ai_confirmed";
}

export interface TaskDetail extends TaskListRow {
  description: string | null;
}

export function isTaskOpen(status: TaskStatus): boolean {
  return status === "pending" || status === "in_progress";
}

const madridDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const madridTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const dateLabel = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function getMadridToday(now: Date): string {
  return madridDate.format(now);
}

export function getMadridTime(now: Date): string {
  return madridTime.format(now);
}

export function formatTaskDate(value: string): string {
  return dateLabel.format(new Date(value));
}

// Solo las actuaciones abiertas con fecha pueden vencer. Para las que vencen hoy, compara también la
// hora si está indicada.
export function isTaskOverdue(task: Pick<TaskListRow, "status" | "due_date" | "due_time">, now: Date): boolean {
  if (!isTaskOpen(task.status) || !task.due_date) return false;

  const today = getMadridToday(now);
  if (task.due_date !== today) return task.due_date < today;
  if (!task.due_time) return false;

  // El formulario envía horas sin segundos y PostgreSQL puede devolverlos.
  const dueTime = task.due_time.length === 5 ? `${task.due_time}:00` : task.due_time;
  return dueTime < getMadridTime(now);
}

// Una tarea pendiente puede completarse directamente. Completarla o cancelarla cierra el flujo.
export const taskTransitions: Record<TaskStatus, readonly TaskStatus[]> = {
  pending: ["in_progress", "completed", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};
