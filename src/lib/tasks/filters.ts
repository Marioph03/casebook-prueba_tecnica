import { z } from "zod";
import {
  taskPriorityLabels,
  taskStatusLabels,
  taskTypeLabels,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from "./model";

type SearchParams = Record<string, string | string[] | undefined>;

// Como en Clientes, un filtro con varios valores se trata como ausente.
function one(value: SearchParams[string]) {
  return typeof value === "string" ? value : "";
}

export function readTaskFilters(params: SearchParams) {
  const parsedCaseId = z.string().uuid().safeParse(one(params.case));
  const q = one(params.q).trim().slice(0, 150);
  const status = one(params.status);
  const priority = one(params.priority);
  const type = one(params.type);
  const page = one(params.page).trim();

  return {
    caseId: parsedCaseId.success ? parsedCaseId.data : "",
    q,
    status: Object.hasOwn(taskStatusLabels, status) ? status as TaskStatus : "",
    priority: Object.hasOwn(taskPriorityLabels, priority) ? priority as TaskPriority : "",
    type: Object.hasOwn(taskTypeLabels, type) ? type as TaskType : "",
    overdueOnly: one(params.overdue) === "yes",
    page: /^\d+$/.test(page) ? Math.min(100000, Math.max(1, Number(page))) : 1,
  } as const;
}
