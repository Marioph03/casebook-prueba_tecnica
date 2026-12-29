import "server-only";

import type { WorkspaceContext } from "@/lib/auth/workspace";
import { createAdminClient } from "@/lib/supabase/admin";

// PostgreSQL comprueba y reserva las dos cuotas antes de llamar al proveedor. Una solicitud válida
// puede consumir cuota aunque el proveedor falle después. Los límites viven en la función SQL.
export async function consumeAssistantQuota(workspace: WorkspaceContext["workspace"]): Promise<string | null> {
  const { data, error } = await createAdminClient().rpc("consume_ai_request", {
    p_org_id: workspace.orgId,
    p_user_id: workspace.userId,
  });

  if (!error) {
    switch (data) {
      case "allowed":
        return null;
      case "user_limit":
        return "Has alcanzado tu límite diario de consultas de IA.";
      case "organization_limit":
        return "Se ha alcanzado el límite diario de consultas de IA del despacho.";
    }

    return "No se pudo verificar el límite de consultas de IA.";
  }

  return error.message === "AI_ACCESS_DENIED"
    ? "Ya no tienes acceso al despacho."
    : "No se pudo verificar el límite de consultas de IA.";
}
