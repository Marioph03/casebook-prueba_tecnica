// Abre el formulario de alta y carga los clientes que pueden recibir un expediente dentro del despacho.

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { requireWorkspace } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
  EmptyState,
  panelClass,
} from "@/components/workspace/ui";

import { CaseForm } from "../case-form";

// Antes de mostrar el formulario se buscan los clientes del despacho que pueden vincularse a un expediente nuevo.
async function Content() {
  const { supabase, workspace } =
    await requireWorkspace();

  const { data: clients, error } = await supabase
    .from("clients")
    .select("id, name")
    .eq("org_id", workspace.orgId)
    .is("archived_at", null)
    .order("name");

  // La fecha límite del formulario corresponde al día actual en Madrid.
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
        title="Nuevo expediente"
        description="Registra un nuevo asunto jurídico para tu despacho."
      />

      {error ? (
        <p role="alert" className="text-sm text-danger-foreground">
          No se pudieron cargar los clientes.
        </p>
      ) : !clients?.length ? (
        <div className={panelClass}>
          <EmptyState
            title="Necesitas registrar un cliente"
            text="Todos los expedientes deben estar vinculados a un cliente."
            href="/clientes/nuevo"
            action="Crear cliente"
          />
        </div>
      ) : (
        <CaseForm clients={clients} today={today} />
      )}
    </WorkspaceShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadState />}>
      <Content />
    </Suspense>
  );
}