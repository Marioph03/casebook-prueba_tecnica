import type { CaseStatus, Jurisdiction } from "../cases/model";
import type { ClientStatus, ClientType } from "../clients/model";
import type { DocumentCategory, ReadingStatus } from "../documents/model";

export const searchCategories = ["all", "client", "case", "document"] as const;
export type SearchCategory = (typeof searchCategories)[number];
export const minimumSearchLength = 2;
export const maximumSearchLength = 120;

type SearchItem = { id: string; title: string };

export type SearchResult =
  | (SearchItem & { kind: "client"; city: string | null; type: ClientType; status: ClientStatus })
  | (SearchItem & { kind: "case"; reference: string; client: string; jurisdiction: Jurisdiction; status: CaseStatus })
  | (SearchItem & {
      kind: "document";
      client: string;
      reference: string | null;
      category: DocumentCategory;
      readingStatus: ReadingStatus;
      match: { excerpt: string | null; page: number | null } | null;
    });

export const searchGroups = {
  client: { label: "Clientes", path: "/clientes" },
  case: { label: "Expedientes", path: "/expedientes" },
  document: { label: "Documentos", path: "/documentos" },
} as const;

export function normalizeSearchQuery(value: string) {
  // Conservamos los acentos para el analizador de texto completo de PostgreSQL.
  return value.normalize("NFC").trim().replace(/\s+/gu, " ");
}

export function groupSearchResults(results: SearchResult[]) {
  const groups: { [K in SearchResult["kind"]]: Extract<SearchResult, { kind: K }>[] } = {
    client: [],
    case: [],
    document: [],
  };

  for (const result of results) {
    switch (result.kind) {
      case "client": groups.client.push(result); break;
      case "case": groups.case.push(result); break;
      case "document": groups.document.push(result); break;
    }
  }

  return groups;
}

export function searchResultHref(result: SearchResult) {
  return searchGroups[result.kind].path + "/" + result.id;
}
