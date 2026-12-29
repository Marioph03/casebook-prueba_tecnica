// Carga una tarea editable con su expediente y los datos necesarios para rellenar el formulario. La
// pantalla respeta el estado de ambos registros.

import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
} from "@/components/workspace/ui";

import {
  isTaskOpen,
  type TaskDetail,
} from "@/lib/tasks/model";

import { TaskForm } from "../../task-form";

interface Props {
  params: Promise<{ id: string }>;
}

async function Content({ params }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error("No se pudo cargar la tarea.");
  }

  if (!data) {
    notFound();
  }

  const task = data as TaskDetail;

  if (!isTaskOpen(task.status)) {
    redirect("/tareas");
  }

  // Las condiciones del expediente también determinan si se puede editar una tarea ya existente.
  const { data: linkedCase, error: caseError } =
    await supabase
      .from("cases")
      .select("id, reference, title, status, archived_at")
      .eq("org_id", workspace.orgId)
      .eq("id", task.case_id)
      .maybeSingle();

  if (caseError) {
    throw new Error("No se pudo cargar el expediente.");
  }

  if (
    !linkedCase ||
    linkedCase.archived_at ||
    linkedCase.status === "closed"
  ) {
    redirect("/tareas");
  }

  return (
    <WorkspaceShell workspace={workspace}>
      <Link
        href="/tareas"
        className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
      >
        <ArrowLeft size={16} />
        Volver a tareas
      </Link>

      <Heading
        title="Editar tarea"
        description={task.title}
      />

      <TaskForm
        initial={task}
        cases={[linkedCase]}
      />
    </WorkspaceShell>
  );
}

export default function EditTaskPage(props: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content {...props} />
    </Suspense>
  );
}