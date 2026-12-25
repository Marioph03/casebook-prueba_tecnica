import {
  taskPriorityLabels,
  taskStatusLabels,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/model";

const badgeClass = "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium";

const priorityColors: Record<TaskPriority, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-amber-50 text-amber-800",
  high: "bg-red-50 text-red-700",
};

const statusColors: Record<TaskStatus, string> = {
  pending: "bg-amber-50 text-amber-800",
  in_progress: "bg-blue-50 text-blue-700",
  completed: "bg-emerald-50 text-emerald-800",
  cancelled: "bg-neutral-100 text-neutral-700",
};

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`${badgeClass} ${priorityColors[priority]}`}>{taskPriorityLabels[priority]}</span>;
}

export function TaskStatusBadge({ status, overdue = false }: { status: TaskStatus; overdue?: boolean }) {
  const color = overdue ? "bg-red-50 text-red-700" : statusColors[status];
  const label = taskStatusLabels[status];

  return <span className={`${badgeClass} ${color}`}>{overdue ? `${label} · Vencida` : label}</span>;
}
