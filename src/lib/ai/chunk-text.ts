// Divide el texto extraído en fragmentos aptos para buscar. El solapamiento conserva parte del contexto
// alrededor de los cortes.

import {
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_CHUNKS,
  type ExtractionResult,
  type DocumentChunk,
  type IndexingResult,
} from "./indexing-model";

// Avanza en ventanas que se solapan para que los términos próximos a un corte puedan seguir apareciendo
// juntos.
export function splitText(
  text: string,
  size = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP
): string[] {
  if (
    !Number.isInteger(size) ||
    !Number.isInteger(overlap) ||
    size <= 0 ||
    overlap < 0 ||
    overlap >= size
  ) {
    throw new Error(
      "Configuración de fragmentación no válida."
    );
  }

  const normalized = text.trim();

  if (!normalized) {
    return [];
  }

  const chunks: string[] = [];

  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(
      start + size,
      normalized.length
    );

    if (end < normalized.length) {
      const lastSpace =
        normalized.lastIndexOf(" ", end);

      const lastLine =
        normalized.lastIndexOf("\n", end);

      const boundary = Math.max(
        lastSpace,
        lastLine
      );

      if (boundary > start + size * 0.6) {
        end = boundary;
      }
    }

    const chunk = normalized
      .slice(start, end)
      .trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= normalized.length) {
      break;
    }

    start = Math.max(
      start + 1,
      end - overlap
    );
  }

  return chunks;
}

// Convierte las páginas extraídas en fragmentos y decide si la lectura quedó completa, parcial o sin
// texto.
export function buildDocumentIndex(
  extraction: ExtractionResult
): IndexingResult {
  const chunks: DocumentChunk[] = [];

  let truncated = false;

  for (const page of extraction.pages) {
    const pageChunks = splitText(page.text);

    for (const content of pageChunks) {
      if (chunks.length >= MAX_CHUNKS) {
        truncated = true;
        break;
      }

      chunks.push({
        page_number: page.pageNumber,
        content,
      });
    }

    if (truncated) {
      break;
    }
  }

  const partial =
    extraction.partial || truncated;

  const status =
    chunks.length === 0
      ? partial &&
        extraction.pagesTotal !== null &&
        extraction.pagesProcessed < extraction.pagesTotal
        ? "partial"
        : "no_text"
      : partial
        ? "partial"
        : "indexed";

  return {
    chunks,

    pagesProcessed:
      extraction.pagesProcessed,

    pagesTotal:
      extraction.pagesTotal,

    status,
  };
}