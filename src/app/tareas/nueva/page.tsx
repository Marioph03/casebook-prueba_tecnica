// Abre el formulario de creación. Un enlace desde un expediente o la agenda puede traer ya
// seleccionados el expediente y la fecha.

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
  EmptyState,
} from "@/components/workspace/ui";

import { TaskForm } from "../task-form";

interface Props {
  searchParams: Promise<{
    case?: string;
    date?: string;
  }>;
}

async function Content({ searchParams }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const params = await searchParams;

  // La agenda envía una fecha de calendario en la URL. Si no es válida, el formulario empieza
  // sin fecha preseleccionada.
  const parsedDate = z.iso.date().safeParse(params.date);
  const selectedDate = parsedDate.success ? parsedDate.data : undefined;

  const { data: cases, error } = await supabase
    .from("cases")
    .select("id, reference, title")
    .eq("org_id", workspace.orgId)
    .is("archived_at", null)
    .neq("status", "closed")
    .order("reference", { ascending: false });

  const selectedCaseId = cases?.find(
    (item) => item.id === params.case
  )?.id;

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
        title="Nueva tarea"
        description="Planifica una actuación, reunión o fecha importante."
      />

      {error ? (
        <p role="alert" className="text-sm text-danger-foreground">
          No se pudieron cargar los expedientes.
        </p>
      ) : !cases?.length ? (
        <EmptyState
          title="No hay expedientes disponibles"
          text="Necesitas un expediente abierto para crear una tarea."
          href="/expedientes/nuevo"
          action="Crear expediente"
        />
      ) : (
        <TaskForm
          key={JSON.stringify([selectedCaseId, selectedDate])}
          cases={cases}
          selectedCaseId={selectedCaseId}
          selectedDate={selectedDate}
        />
      )}
    </WorkspaceShell>
  );
}

export default function NewTaskPage(props: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content {...props} />
    </Suspense>
  );
}
