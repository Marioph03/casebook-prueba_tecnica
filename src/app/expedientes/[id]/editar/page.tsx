// Valida la ficha que se va a editar y carga el formulario correspondiente. Los expedientes cerrados o
// archivados quedan fuera de este flujo.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
  EmptyState,
  panelClass,
} from "@/components/workspace/ui";

import type { CaseClientOption, CaseFormData, CaseStatus } from "@/lib/cases/model";

import { CaseForm } from "../../case-form";

interface Props {
  params: Promise<{ id: string }>;
}

// Carga el expediente del despacho y decide si puede mostrar el formulario de edición.
async function Content({ params }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const { id } = await params;

  // Un identificador mal formado sigue la misma ruta de página no encontrada que un expediente inexistente.
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const { data: item, error } = await supabase
    .from("cases")
    .select(`
      id,
      version,
      reference,
      client_id,
      title,
      jurisdiction,
      subject,
      description,
      phase,
      opposing_party,
      court,
      court_case_number,
      nig,
      opened_on,
      status,
      archived_at,
      client:clients(id, name)
    `)
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<CaseFormData & {
      reference: string;
      status: CaseStatus;
      archived_at: string | null;
      client: CaseClientOption | null;
    }, { merge: false }>();

  if (error) {
    throw new Error("No se pudo cargar el expediente.");
  }

  if (!item) {
    notFound();
  }

  const { client } = item;
  if (!client) {
    throw new Error("No se pudo cargar el cliente.");
  }

  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Madrid",
  }).format(new Date());

  return (
    <WorkspaceShell workspace={workspace}>
      <Link
        href="/expedientes"
        className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
      >
        <ArrowLeft size={16} />
        Expedientes
      </Link>

      <Heading
        title="Editar expediente"
        description={`${item.reference} · ${item.title}`}
      />

      {item.archived_at || item.status === "closed" ? (
        <div className={panelClass}>
          <EmptyState
            title="Expediente no editable"
            text="Los expedientes cerrados o archivados no pueden modificarse."
            href="/expedientes"
            action="Volver a expedientes"
          />
        </div>
      ) : (
        <CaseForm
          initial={item}
          clients={[client]}
          today={today}
        />
      )}
    </WorkspaceShell>
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content params={params} />
    </Suspense>
  );
}
