import { Suspense } from "react";

import {
  requireWorkspace,
} from "@/lib/auth/workspace";

import {
  WorkspaceShell,
} from "@/components/workspace/workspace-shell";

import {
  Heading,
  LoadState,
} from "@/components/workspace/ui";

import {
  AssistantTest,
} from "./assistant-test";

async function Content() {
  const { supabase, workspace } =
    await requireWorkspace();

  const { data: cases, error } =
    await supabase
      .from("cases")
      .select("id, reference, title")
      .eq("org_id", workspace.orgId)
      .is("archived_at", null)
      .order("created_at", {
        ascending: false,
      })
      .limit(100);

  return (
    <WorkspaceShell workspace={workspace}>
      <Heading
        title="LexDesk AI"
        description="Consulta la información de tu despacho mediante inteligencia artificial."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
        >
          No se pudo cargar el asistente.
        </p>
      ) : (
        <AssistantTest
          cases={cases ?? []}
        />
      )}
    </WorkspaceShell>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<LoadState />}>
      <Content />
    </Suspense>
  );
}