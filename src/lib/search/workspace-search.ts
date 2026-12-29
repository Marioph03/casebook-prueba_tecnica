import "server-only";

import type { WorkspaceContext } from "@/lib/auth/workspace";
import type { SearchCategory, SearchResult } from "./model";

type WorkspaceSearchRow = {
  id: string;
  title: string;
} & (
  | { kind: "client"; context: string | null; classification: Extract<SearchResult, { kind: "client" }>["type"]; status: Extract<SearchResult, { kind: "client" }>["status"] }
  | { kind: "case"; context: string; reference: string; classification: Extract<SearchResult, { kind: "case" }>["jurisdiction"]; status: Extract<SearchResult, { kind: "case" }>["status"] }
  | {
      kind: "document";
      context: string;
      reference: string | null;
      classification: Extract<SearchResult, { kind: "document" }>["category"];
      status: Extract<SearchResult, { kind: "document" }>["readingStatus"];
      content_match: boolean;
      excerpt: string | null;
      page_number: number | null;
    }
);

function toSearchResult(row: WorkspaceSearchRow): SearchResult {
  const item = { id: row.id, title: row.title };

  switch (row.kind) {
    case "client":
      return { ...item, kind: row.kind, city: row.context, type: row.classification, status: row.status };
    case "case":
      return { ...item, kind: row.kind, client: row.context, reference: row.reference, jurisdiction: row.classification, status: row.status };
    case "document":
      return {
        ...item,
        kind: row.kind,
        client: row.context,
        reference: row.reference,
        category: row.classification,
        readingStatus: row.status,
        match: row.content_match ? { excerpt: row.excerpt, page: row.page_number } : null,
      };
  }
}

export async function searchWorkspace(
  { supabase, workspace }: WorkspaceContext,
  query: string,
  category: SearchCategory,
  signal: AbortSignal,
): Promise<SearchResult[]> {
  const { data, error } = await supabase.rpc("search_workspace", {
    p_org_id: workspace.orgId,
    p_query: query,
    p_category: category,
  }).abortSignal(signal);

  if (error || !Array.isArray(data)) throw new Error("No se pudo completar la búsqueda global.");
  return (data as WorkspaceSearchRow[]).map(toSearchResult);
}
