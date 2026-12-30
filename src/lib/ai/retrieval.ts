// Recoge datos de expedientes, documentos y tareas para fundamentar una respuesta. Cada búsqueda usa el
// despacho autenticado y, si se eligió, el expediente correspondiente.

import "server-only";

import type { WorkspaceContext } from "@/lib/auth/workspace";
import { caseStatusLabels, formatCaseDate, jurisdictionLabels, type CaseStatus, type Jurisdiction } from "@/lib/cases/model";
import { readingStatusLabels, type ReadingStatus } from "@/lib/documents/model";
import { formatTaskDate, taskStatusLabels, type TaskListRow } from "@/lib/tasks/model";

import { buildSearchQuery } from "./search-query";

import {
  type AssistantAnswer,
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
const OPEN_TASK_LIMIT = 10;

const openCaseTasksQuestion = /^(?:(?:cuáles son|muéstrame|enumera|lista) las |qué )(?:actuaciones|tareas) (?:pendientes(?: y en curso)?|abiertas)(?: (?:de|en) este expediente)?$/iu;
const caseSummaryQuestion = /^(?:resume (?:la información disponible de )?este expediente|haz un resumen de este expediente)$/iu;
const caseDocumentsQuestion = /^(?:qué documentación tenemos registrada|qué documentos hay) en este expediente$/iu;

type OpenTask = Pick<TaskListRow, "case_id" | "title" | "type" | "status" | "priority" | "due_date" | "due_time">;

// Los textos de los registros pueden contener corchetes. Solo el servidor inserta enlaces de cita.
function quoteRecord(value: string) {
  return value.replace(/\[(S\d+)\]/g, "［$1］");
}

function taskRecord(task: OpenTask) {
  const date = task.due_date ? formatTaskDate(task.due_date) : "Sin fecha";
  const time = task.due_time ? ` a las ${task.due_time.slice(0, 5)}` : "";
  return `${quoteRecord(task.title)} · ${taskStatusLabels[task.status]} · ${date}${time}`;
}

export async function retrieveAssistantContext(
  request: AssistantRequest,
  { supabase, workspace }: WorkspaceContext,
): Promise<RetrievedContext & { recordAnswer?: AssistantAnswer; caseSummary?: boolean }> {
  const sources: AssistantSource[] = [];

  const warnings: string[] = [];
  const question = request.question.trim().replace(/\s+/gu, " ").replace(/^¿|[?.]+$/gu, "");
  const caseSummary = Boolean(request.caseId && caseSummaryQuestion.test(question));
  const caseDocuments = Boolean(request.caseId && caseDocumentsQuestion.test(question));

  let contextLength = 0;

  async function readOpenTasks() {
    let query = supabase
      .from("tasks")
      .select("id, case_id, title, type, status, priority, due_date, due_time", { count: "exact" })
      .eq("org_id", workspace.orgId)
      .in("status", ["pending", "in_progress"]);

    if (request.caseId) query = query.eq("case_id", request.caseId);

    const { data, error, count } = await query
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("due_time", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(OPEN_TASK_LIMIT);

    if (error) throw new Error("TASK_SEARCH_FAILED");

    return { tasks: (data ?? []) as OpenTask[], count };
  }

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

    const summary = caseSummary ? [
      `${item.reference} — ${item.title}`,
      item.status && `Estado: ${caseStatusLabels[item.status as CaseStatus]}`,
      item.jurisdiction && `Jurisdicción: ${jurisdictionLabels[item.jurisdiction as Jurisdiction]}`,
      item.opened_on && `Apertura: ${formatCaseDate(item.opened_on)}`,
      item.closed_on && `Cierre: ${formatCaseDate(item.closed_on)}`,
      item.subject && `Asunto: ${item.subject}`,
      item.phase && `Fase: ${item.phase}`,
      item.court && `Órgano: ${item.court}`,
      item.description && `Descripción registrada: ${item.description}`,
    ].filter(Boolean).join("\n") : null;

    if (!caseDocuments) addSource({
      type: "case",

      title:
        `${item.reference} — ${item.title}`,

      href:
        `/expedientes/${item.id}`,

      pageNumber: null,

      excerpt: summary ? quoteRecord(summary) : JSON.stringify({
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

  // El listado de un expediente es una lectura de registros. El modelo no necesita interpretar esos datos.
  if (request.caseId && openCaseTasksQuestion.test(question)) {
    const { tasks, count } = await readOpenTasks();
    const taskSources = tasks.map((task, index): AssistantSource => ({
        id: `S${index + 1}`,
        title: task.title,
        type: "task",
        href: `/expedientes/${task.case_id}#tareas`,
        pageNumber: null,
        excerpt: taskRecord(task),
    }));

    if (count !== null && count > tasks.length) {
      warnings.push(`Se muestran ${tasks.length} de ${count} actuaciones abiertas. En la ficha del expediente puedes consultar el listado.`);
    }

    const answer = taskSources.length
      ? "Actuaciones pendientes y en curso del expediente:\n\n" +
        taskSources.map(({ excerpt, id }) => `• ${excerpt} [${id}]`).join("\n")
      : "Este expediente no tiene actuaciones pendientes ni en curso.";

    return {
      sources: taskSources,
      warnings,
      recordAnswer: { answer, sources: taskSources, warnings, insufficientInformation: false, mode: "records" },
    };
  }

  // Se buscan fragmentos de texto que coincidan con los términos de la pregunta.

  const searchQuery = caseSummary || caseDocuments ? "" : buildSearchQuery(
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

    const documents = data ?? [];
    if (caseSummary) {
      const selectedDocuments = documents
        .filter(({ reading_status }) => reading_status === "indexed" || reading_status === "partial")
        .slice(0, 4);
      if (selectedDocuments.length) {
        // Una muestra por documento evita buscar las palabras «resume este expediente» dentro del PDF.
        const { data: chunks, error: chunkError } = await supabase
          .from("document_chunks")
          .select("document_id, page_number, content, documents!inner(case_id, reading_status)")
          .eq("org_id", workspace.orgId)
          .eq("documents.case_id", request.caseId)
          .in("documents.reading_status", ["indexed", "partial"])
          .in("document_id", selectedDocuments.map(({ id }) => id))
          .eq("chunk_index", 0)
          .limit(4);

        if (chunkError) throw new Error("DOCUMENT_SEARCH_FAILED");

        for (const document of selectedDocuments) {
          const chunk = chunks?.find(({ document_id }) => document_id === document.id);
          if (!chunk) continue;
          addSource({
            type: "document",
            title: document.display_name,
            href: `/documentos/${document.id}`,
            pageNumber: chunk.page_number,
            excerpt: chunk.content,
            partial: document.reading_status === "partial",
          });
        }

        if (sources.some(({ type }) => type === "document")) {
          warnings.push("El resumen usa una muestra de los documentos indexados. Consulta los originales para revisar su contenido completo.");
        }
      }
      if (documents.some((document) => !sources.some(({ href }) => href === `/documentos/${document.id}`))) {
        warnings.push("Algunos documentos solo se tienen en cuenta por los datos de su ficha.");
      }
    }

    for (const document of caseSummary ? documents.slice(0, 4) : documents) {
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

        excerpt: caseSummary || caseDocuments
          ? `${quoteRecord(document.display_name)} · ${readingStatusLabels[document.reading_status as ReadingStatus]}`
          : JSON.stringify({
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

  if (!caseDocuments && (request.caseId || taskQuestion)) {
    const { tasks, count } = await readOpenTasks();

    for (const task of caseSummary ? tasks.slice(0, 3) : tasks) {
      addSource({
        type: "task",

        title: task.title,

        href:
          `/expedientes/${task.case_id}#tareas`,

        pageNumber: null,

        excerpt: caseSummary ? taskRecord(task) : JSON.stringify({
          title: task.title,
          type: task.type,
          status: task.status,
          priority: task.priority,
          due_date: task.due_date,
          due_time: task.due_time,
        }),
      });
    }

    if (caseSummary && (count ?? tasks.length) > 3) {
      warnings.push("El resumen incluye hasta tres actuaciones abiertas por fecha.");
    } else if ((count ?? 0) > tasks.length) {
      warnings.push(
        "La consulta de tareas está limitada a diez actuaciones abiertas."
      );
    }
  }

  if (caseDocuments) {
    const answer = sources.length
      ? "Documentos registrados\n" + sources.map(({ excerpt, id }) => `• ${excerpt} [${id}]`).join("\n")
      : "No hay documentos registrados en este expediente.";
    return {
      sources,
      warnings,
      recordAnswer: { answer, sources, warnings, insufficientInformation: false, mode: "records" },
    };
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
    caseSummary,
  };
}
