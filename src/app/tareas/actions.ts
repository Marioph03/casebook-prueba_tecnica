// Guarda tareas y reuniones, valida sus fechas y aplica sus cambios de estado. Después de guardar,
// actualiza las pantallas donde se muestran.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import {
  taskTransitions,
  type TaskStatus,
} from "@/lib/tasks/model";

// Comprueba los datos de la actuación, incluida la relación entre fecha y hora.
const taskSchema = z.object({
  case_id: z.string().uuid(),

  title: z.string().trim().min(1).max(160),

  description: z.string().trim().max(2000),

  priority: z.enum(["low", "medium", "high"]),

  type: z.enum([
    "task",
    "meeting",
    "important_date",
  ]),

  due_date: z.iso.date().nullable(),

  due_time: z.string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
}).refine(
  (data) => !data.due_time || data.due_date,
  {
    message: "La hora requiere una fecha.",
    path: ["due_time"],
  }
);

type TaskResult =
  | { success: true; id: string }
  | { success: false; error: string };

// Hace que Inicio, Agenda, Tareas y el expediente vuelvan a leer los datos después de guardar.
function refreshTaskPaths(caseId: string) {
  revalidatePath("/");
  revalidatePath("/tareas");
  revalidatePath("/agenda");
  revalidatePath(`/expedientes/${caseId}`);
}

// Decide entre alta y edición y usa la versión de la tarea cuando se actualiza un registro existente.
export async function saveTask(
  input: unknown,
  id?: string,
  version?: number
): Promise<TaskResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = taskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Revisa los datos introducidos.",
    };
  }

  const data = parsed.data;

  const { data: linkedCase, error: caseError } =
    await supabase
      .from("cases")
      .select("id, status, archived_at")
      .eq("org_id", workspace.orgId)
      .eq("id", data.case_id)
      .maybeSingle();

  if (
    caseError ||
    !linkedCase ||
    linkedCase.archived_at ||
    linkedCase.status === "closed"
  ) {
    return {
      success: false,
      error: "El expediente no admite nuevas modificaciones.",
    };
  }

  const payload = {
    title: data.title,
    description: data.description || null,
    priority: data.priority,
    type: data.type,
    due_date: data.due_date,
    due_time: data.due_time,
  };

  if (id !== undefined) {
    if (
      !z.string().uuid().safeParse(id).success ||
      !z.number().int().positive().safeParse(version).success
    ) {
      return {
        success: false,
        error: "Solicitud no válida.",
      };
    }

    const { data: updated, error } = await supabase
      .from("tasks")
      .update(payload)
      .eq("id", id)
      .eq("org_id", workspace.orgId)
      .eq("case_id", data.case_id)
      .eq("version", version!)
      .in("status", ["pending", "in_progress"])
      .select("id")
      .maybeSingle();

    if (error || !updated) {
      return {
        success: false,
        error:
          "No se pudo actualizar la tarea. Comprueba su estado o recarga la página.",
      };
    }

    refreshTaskPaths(data.case_id);

    return { success: true, id: updated.id };
  }

  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      ...payload,
      org_id: workspace.orgId,
      case_id: data.case_id,
      assigned_to: workspace.userId,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      success: false,
      error: "No se pudo crear la tarea.",
    };
  }

  refreshTaskPaths(data.case_id);

  return { success: true, id: created.id };
}

const transitionSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int().positive(),
  status: z.enum([
    "pending",
    "in_progress",
    "completed",
    "cancelled",
  ]),
});

// Valida el identificador, la organización y el estado de destino antes de actualizar la tarea.
export async function changeTaskStatus(
  input: unknown
): Promise<TaskResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = transitionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Solicitud no válida.",
    };
  }

  const { id, version, status } = parsed.data;

  const { data: task, error: readError } =
    await supabase
      .from("tasks")
      .select("id, case_id, status, version")
      .eq("org_id", workspace.orgId)
      .eq("id", id)
      .maybeSingle();

  if (readError || !task || task.version !== version) {
    return {
      success: false,
      error: "La tarea no está disponible o ha cambiado.",
    };
  }

  const allowed =
    taskTransitions[task.status as TaskStatus];

  if (!allowed?.includes(status)) {
    return {
      success: false,
      error: "El cambio de estado no está permitido.",
    };
  }

  const { data: updated, error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .eq("version", version)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return {
      success: false,
      error:
        "No se pudo cambiar el estado. Comprueba que el expediente siga abierto.",
    };
  }

  refreshTaskPaths(task.case_id);

  return { success: true, id: updated.id };
}