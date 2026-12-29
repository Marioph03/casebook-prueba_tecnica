// Abre la edición de un documento disponible del despacho. La pantalla carga los metadatos que se
// pueden cambiar y su versión actual.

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

import { EditDocumentForm } from "./edit-form";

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

  // La consulta trae los campos editables y la versión de la ficha dentro del despacho autenticado.
  const { data: document, error } =
    await supabase
      .from("documents")
      .select(`
        id,
        display_name,
        category,
        description,
        document_date,
        storage_status,
        archived_at,
        version
      `)
      .eq("org_id", workspace.orgId)
      .eq("id", id)
      .maybeSingle();

  if (error) {
    throw new Error("No se pudo cargar el documento.");
  }

  if (!document) {
    notFound();
  }

  if (
    document.archived_at ||
    document.storage_status !== "stored"
  ) {
    redirect(`/documentos/${id}`);
  }

  return (
    <WorkspaceShell workspace={workspace}>
      <Link
        href={`/documentos/${id}`}
        className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
      >
        <ArrowLeft size={16} />

        Volver al documento
      </Link>

      <Heading
        title="Editar documento"
        description="Actualiza la información sin modificar el archivo original."
      />

      <EditDocumentForm document={document} />
    </WorkspaceShell>
  );
}

export default function EditDocumentPage({
  params,
}: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content params={params} />
    </Suspense>
  );
}