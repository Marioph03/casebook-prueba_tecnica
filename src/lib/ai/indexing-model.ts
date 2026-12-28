// Centraliza los límites y los tipos del lector de documentos. La extracción, la división y el guardado
// del índice usan estas mismas formas de datos.

// Los límites mantienen acotado el trabajo de lectura y la cantidad de fragmentos guardados por
// documento.
export const MAX_INDEXED_PAGES = 25;

export const MAX_CHUNKS = 500;

export const CHUNK_SIZE = 1200;

export const CHUNK_OVERLAP = 200;

export const MAX_EXTRACTED_CHARACTERS = 400_000;

export interface ExtractedPage {
  pageNumber: number | null;
  text: string;
}

export interface ExtractionResult {
  pages: ExtractedPage[];
  pagesProcessed: number;
  pagesTotal: number | null;
  partial: boolean;
}

export interface DocumentChunk {
  page_number: number | null;
  content: string;
}

export type IndexingStatus =
  | "indexed"
  | "partial"
  | "no_text";

export interface IndexingResult {
  chunks: DocumentChunk[];
  pagesProcessed: number;
  pagesTotal: number | null;
  status: IndexingStatus;
}