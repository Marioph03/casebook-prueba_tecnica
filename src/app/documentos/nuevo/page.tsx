// Prepara los clientes y expedientes que se ofrecen al incorporar un documento. Los parámetros de la
// URL permiten iniciar la carga desde una ficha relacionada.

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

import { DocumentForm } from "../document-form";

type Query = {
  client?: string;
  case?: string;
};

interface Props {
  searchParams: Promise<Query>;
}

async function Content({ searchParams }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const params = await searchParams;

  const [clientsResult, casesResult] =
    await Promise.all([
      supabase
        .from("clients")
        .select("id, name")
        .eq("org_id", workspace.orgId)
        .is("archived_at", null)
        .order("name"),

      supabase
        .from("cases")
        .select("id, client_id, reference, title")
        .eq("org_id", workspace.orgId)
        .is("archived_at", null)
        .neq("status", "closed")
        .order("reference", {
          ascending: false,
        }),
    ]);

  const clients = clientsResult.data ?? [];

  // Las opciones del formulario solo incluyen expedientes cuyos clientes también están disponibles.
  const clientIds = new Set(
    clients.map((client) => client.id)
  );

  const cases = (casesResult.data ?? []).filter(
    (item) => clientIds.has(item.client_id)
  );

  // Un expediente válido aporta el cliente asociado. Si no está disponible, conservamos solo
  // la selección de cliente que figure entre las opciones.
  const initialCase = cases.find(
    (item) => item.id === params.case
  );

  const initialClientId =
    initialCase?.client_id ??
    (
      params.client &&
      clientIds.has(params.client)
        ? params.client
        : ""
    );

  return (
    <WorkspaceShell workspace={workspace}>
      <Link
        href="/documentos"
        className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
      >
        <ArrowLeft size={16} />

        Volver a documentos
      </Link>

      <Heading
        title="Nuevo documento"
        description="Incorpora documentación jurídica y vincúlala a tus clientes y expedientes."
      />

      {clientsResult.error || casesResult.error ? (
        <section className={panelClass + " p-6"}>
          <p
            role="alert"
            className="text-sm text-danger-foreground"
          >
            No se pudieron cargar los clientes
            y expedientes.
          </p>
        </section>
      ) : clients.length === 0 ? (
        <div className={panelClass}>
          <EmptyState
            title="Necesitas un cliente"
            text="Antes de incorporar documentos debes crear un cliente en el despacho."
            href="/clientes/nuevo"
            action="Crear cliente"
          />
        </div>
      ) : (
        <DocumentForm
          clients={clients}
          cases={cases}
          initialClientId={initialClientId}
          initialCaseId={initialCase?.id ?? ""}
        />
      )}
    </WorkspaceShell>
  );
}

export default function NewDocumentPage({
  searchParams,
}: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}