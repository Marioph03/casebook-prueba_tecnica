// Comparte las etiquetas visuales de prioridad y estado entre las pantallas que presentan tareas.

import {
  taskPriorityLabels,
  taskStatusLabels,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/model";
import { statusClass } from "./ui";

const priorityColors: Record<TaskPriority, string> = {
  low: "bg-app-muted text-app-secondary",
  medium: "bg-warning-surface text-warning-foreground",
  high: "bg-danger-surface text-danger-foreground",
};

const statusColors: Record<TaskStatus, string> = {
  pending: "bg-warning-surface text-warning-foreground",
  in_progress: "bg-info-surface text-info-foreground",
  completed: "bg-success-surface text-success-foreground",
  cancelled: "bg-app-muted text-app-secondary",
};

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`${statusClass} ${priorityColors[priority]}`}>{taskPriorityLabels[priority]}</span>;
}

// El vencimiento se calcula al mostrar la tarea. Se añade a la etiqueta sin crear un estado
// nuevo ni perder el estado guardado.
export function TaskStatusBadge({ status, overdue = false }: { status: TaskStatus; overdue?: boolean }) {
  const color = overdue ? "bg-danger-surface text-danger-foreground" : statusColors[status];
  const label = taskStatusLabels[status];

  return <span className={`${statusClass} ${color}`}>{overdue ? `${label} · Vencida` : label}</span>;
}
