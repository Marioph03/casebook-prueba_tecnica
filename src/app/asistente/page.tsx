// Prepara los expedientes que se pueden seleccionar en el chat. También resuelve los enlaces directos
// que llegan con un expediente preseleccionado.

import { Suspense } from "react";
import type { Metadata } from "next";
import { z } from "zod";
import { ASSISTANT_NAME } from "@/lib/brand";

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
  isAssistantEnabled,
} from "@/lib/ai/provider";

import {
  AssistantChat,
} from "./assistant-chat";

export const metadata: Metadata = {
  title: { absolute: ASSISTANT_NAME },
};

interface Props {
  searchParams: Promise<{
    case?: string;
  }>;
}

async function Content({
  searchParams,
}: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const params = await searchParams;

  const parsedCase = z.string()
    .uuid()
    .safeParse(params.case);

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

  const caseOptions = cases ?? [];
  let scopeError = false;

  // Un enlace directo puede apuntar a un expediente anterior a los cien del selector.
  if (
    !error &&
    parsedCase.success &&
    !caseOptions.some((item) => item.id === parsedCase.data)
  ) {
    const { data: requestedCase, error: requestedCaseError } = await supabase
      .from("cases")
      .select("id, reference, title")
      .eq("org_id", workspace.orgId)
      .eq("id", parsedCase.data)
      .is("archived_at", null)
      .maybeSingle();

    scopeError = Boolean(requestedCaseError);

    if (requestedCase) {
      caseOptions.unshift(requestedCase);
    }
  }


  const initialCaseId =
    parsedCase.success &&
    caseOptions.some(
      (item) => item.id === parsedCase.data
    )
      ? parsedCase.data
      : "";

  // Si el enlace pide un expediente que no se pudo resolver, se avisa en lugar de ampliar la
  // consulta a todo el despacho.
  const invalidScope =
    Boolean(params.case) &&
    !initialCaseId;

  return (
    <WorkspaceShell workspace={workspace}>
      <Heading
        title={ASSISTANT_NAME}
        description="Tu asistente inteligente para consultar y organizar la información jurídica del despacho."
      />

      {error || scopeError || invalidScope ? (
        <p
          role="alert"
          className="rounded-xl bg-danger-surface p-5 text-sm text-danger-foreground"
        >
          {error || scopeError
            ? "No se pudo cargar el asistente."
            : "El expediente solicitado no está disponible."}
        </p>
      ) : (
        <AssistantChat
          key={initialCaseId || "organization"}
          cases={caseOptions}
          initialCaseId={initialCaseId}
          enabled={isAssistantEnabled()}
        />
      )}
    </WorkspaceShell>
  );
}

export default function AssistantPage(
  props: Props
) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content {...props} />
    </Suspense>
  );
}
