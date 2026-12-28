// Comparte las etiquetas visuales de prioridad y estado entre las pantallas que presentan tareas.

import {
  taskPriorityLabels,
  taskStatusLabels,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/model";

const badgeClass = "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium";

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
  return <span className={`${badgeClass} ${priorityColors[priority]}`}>{taskPriorityLabels[priority]}</span>;
}

export function TaskStatusBadge({ status, overdue = false }: { status: TaskStatus; overdue?: boolean }) {
  const color = overdue ? "bg-danger-surface text-danger-foreground" : statusColors[status];
  const label = taskStatusLabels[status];

  return <span className={`${badgeClass} ${color}`}>{overdue ? `${label} · Vencida` : label}</span>;
}
