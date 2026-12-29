// Recoge datos de expedientes, documentos y tareas para fundamentar una respuesta. Cada búsqueda usa el
// despacho autenticado y, si se eligió, el expediente correspondiente.

import "server-only";

import type { WorkspaceContext } from "@/lib/auth/workspace";

import { buildSearchQuery } from "./search-query";

import {
  type AssistantRequest,
  type AssistantSource,
  type RetrievedContext,
} from "./assistant-model";

interface SearchRow {
  chunk_id: string;
  document_id: string;
  document_name: string;
  page_number: number | null;
  chunk_index: number;
  content: string;
  reading_status: string;
  relevance: number;
}

// El presupuesto de caracteres limita el texto que puede salir hacia el proveedor en una sola consulta.
const MAX_CONTEXT_CHARACTERS = 22000;

export async function retrieveAssistantContext(
  request: AssistantRequest,
  { supabase, workspace }: WorkspaceContext,
): Promise<RetrievedContext> {
  const sources: AssistantSource[] = [];

  const warnings: string[] = [];

  let contextLength = 0;

  // Cada fuente nueva recibe un identificador de cita y solo entra si queda espacio en el contexto de
  // la pregunta.
  function addSource(
    source: Omit<AssistantSource, "id">
  ) {
    const length =
      source.excerpt.length +
      source.title.length;

    if (
      contextLength + length >
      MAX_CONTEXT_CHARACTERS
    ) {
      if (
        !warnings.includes(
          "Se ha alcanzado el límite de contexto."
        )
      ) {
        warnings.push(
          "Se ha alcanzado el límite de contexto."
        );
      }

      return;
    }

    sources.push({
      ...source,
      id: `S${sources.length + 1}`,
    });

    contextLength += length;
  }

  // Primero se comprueba que el expediente seleccionado esté accesible en el despacho.

  if (request.caseId) {
    const { data: item, error } =
      await supabase
        .from("cases")
        .select(`
          id,
          reference,
          title,
          jurisdiction,
          subject,
          description,
          phase,
          status,
          court,
          opened_on,
          closed_on,
          archived_at
        `)
        .eq("org_id", workspace.orgId)
        .eq("id", request.caseId)
        .maybeSingle();

    if (error || !item) {
      throw new Error("CASE_NOT_AVAILABLE");
    }

    if (item.archived_at) {
      throw new Error("CASE_NOT_AVAILABLE");
    }

    addSource({
      type: "case",

      title:
        `${item.reference} — ${item.title}`,

      href:
        `/expedientes/${item.id}`,

      pageNumber: null,

      excerpt: JSON.stringify({
        reference: item.reference,
        title: item.title,
        jurisdiction: item.jurisdiction,
        subject: item.subject,
        description: item.description,
        phase: item.phase,
        status: item.status,
        court: item.court,
        opened_on: item.opened_on,
        closed_on: item.closed_on,
      }).slice(0, 4000),
    });
  }

  // Se buscan fragmentos de texto que coincidan con los términos de la pregunta.

  const searchQuery = buildSearchQuery(
    request.question
  );

  if (searchQuery) {
    const { data, error } =
      await supabase.rpc(
        "search_document_chunks",
        {
          p_org_id: workspace.orgId,
          p_case_id: request.caseId,
          p_query: searchQuery,
          p_limit: 8,
        }
      );

    if (error) {
      throw new Error("DOCUMENT_SEARCH_FAILED");
    }

    const chunks =
      (data ?? []) as SearchRow[];

    for (const chunk of chunks) {
      addSource({
        type: "document",

        title: chunk.document_name,

        href:
          `/documentos/${chunk.document_id}`,

        pageNumber: chunk.page_number,

        excerpt: chunk.content,

        partial:
          chunk.reading_status === "partial",
      });
    }
  }

  // Con expediente seleccionado, los metadatos sirven para responder sobre los archivos registrados.

  if (request.caseId) {
    const { data, error, count } =
      await supabase
        .from("documents")
        .select(`
          id,
          display_name,
          category,
          reading_status,
          document_date
        `, {
          count: "exact",
        })
        .eq("org_id", workspace.orgId)
        .eq("case_id", request.caseId)
        .eq("storage_status", "stored")
        .is("archived_at", null)
        .order("created_at", {
          ascending: false,
        })
        .limit(10);

    if (error) {
      throw new Error("DOCUMENT_LIST_FAILED");
    }

    for (const document of data ?? []) {
      const href =
        `/documentos/${document.id}`;

      const alreadyIncluded =
        sources.some(
          (source) =>
            source.href === href
        );

      if (alreadyIncluded) continue;

      addSource({
        type: "document",

        title: document.display_name,

        href,

        pageNumber: null,

        metadataOnly: true,

        excerpt: JSON.stringify({
          name: document.display_name,
          category: document.category,
          date: document.document_date,
          reading_status:
            document.reading_status,
          metadata_only: true,
        }),
      });
    }

    if ((count ?? 0) > (data ?? []).length) {
      warnings.push(
        "El inventario documental está limitado a diez registros."
      );
    }
  }

  // Las tareas abiertas se incluyen cuando hay un expediente o la pregunta trata de actuaciones.

  const taskQuestion =
    /tarea|actuaci[oó]n|reuni[oó]n|reuniones|vencimiento|pendiente|agenda|plazo|fecha|atrasad|vencid/i
      .test(request.question);

  if (request.caseId || taskQuestion) {
    let query = supabase
      .from("tasks")
      .select(`
        id,
        case_id,
        title,
        type,
        status,
        priority,
        due_date,
        due_time
      `, {
        count: "exact",
      })
      .eq("org_id", workspace.orgId)
      .in("status", [
        "pending",
        "in_progress",
      ]);

    if (request.caseId) {
      query = query.eq(
        "case_id",
        request.caseId
      );
    }

    const { data, error, count } =
      await query
        .order("due_date", {
          ascending: true,
          nullsFirst: false,
        })
        .order("due_time", {
          ascending: true,
          nullsFirst: false,
        })
        .order("id", {
          ascending: true,
        })
        .limit(10);

    if (error) {
      throw new Error("TASK_SEARCH_FAILED");
    }

    for (const task of data ?? []) {
      addSource({
        type: "task",

        title: task.title,

        href:
          `/expedientes/${task.case_id}#tareas`,

        pageNumber: null,

        excerpt: JSON.stringify({
          title: task.title,
          type: task.type,
          status: task.status,
          priority: task.priority,
          due_date: task.due_date,
          due_time: task.due_time,
        }),
      });
    }

    if ((count ?? 0) > (data ?? []).length) {
      warnings.push(
        "La consulta de tareas está limitada a diez actuaciones abiertas."
      );
    }
  }

  if (
    sources.some(
      (source) => source.partial
    )
  ) {
    warnings.push(
      "Algunos documentos solo están indexados parcialmente."
    );
  }

  return {
    sources,
    warnings,
  };
}
