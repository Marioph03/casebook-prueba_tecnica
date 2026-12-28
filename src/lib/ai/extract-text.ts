// Lee los bytes de PDF y TXT de forma acotada. Conserva el número de página disponible y registra si
// solo se pudo extraer parte del contenido.

import "server-only";

import {
  MAX_INDEXED_PAGES,
  MAX_EXTRACTED_CHARACTERS,
  type ExtractedPage,
  type ExtractionResult,
} from "./indexing-model";

// Quita caracteres de control y reduce el espaciado sin eliminar la separación entre párrafos.
function normalizeText(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Procesa un número limitado de páginas y de caracteres. Libera cada página al terminar y cierra el
// lector incluso si se produce un error.
async function extractPdf(
  bytes: Uint8Array
): Promise<ExtractionResult> {
  const { getDocument } = await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  );

  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    disableFontFace: true,
  });

  try {
    const pdf = await loadingTask.promise;

    const pages: ExtractedPage[] = [];

    const pagesTotal = pdf.numPages;

    const pageLimit = Math.min(
      pagesTotal,
      MAX_INDEXED_PAGES
    );

    let characters = 0;
    let pagesProcessed = 0;
    let truncated = false;
    let emptyPages = 0;

    for (
      let pageNumber = 1;
      pageNumber <= pageLimit;
      pageNumber++
    ) {
      const remaining =
        MAX_EXTRACTED_CHARACTERS - characters;

      if (remaining <= 0) {
        truncated = true;
        break;
      }

      const page = await pdf.getPage(pageNumber);

      try {
        const content = await page.getTextContent();

        const parts: string[] = [];

        for (const item of content.items) {
          if ("str" in item) {
            parts.push(item.str);

            parts.push(
              item.hasEOL ? "\n" : " "
            );
          }
        }

        const text = normalizeText(parts.join(""));

        const limitedText = text.slice(0, remaining);

        if (limitedText.length < text.length) {
          truncated = true;
        }

        if (limitedText) {
          pages.push({
            pageNumber,
            text: limitedText,
          });
        } else {
          emptyPages++;
        }

        characters += limitedText.length;
        pagesProcessed++;

        if (truncated) break;
      } finally {
        page.cleanup();
      }
    }

    return {
      pages,
      pagesProcessed,
      pagesTotal,

      partial:
        truncated ||
        pagesProcessed < pagesTotal ||
        emptyPages > 0,
    };
  } finally {
    await loadingTask.destroy();
  }
}

// Decodifica el archivo como UTF-8 y aplica el mismo límite de texto que se usa para los PDF.
function extractTxt(
  bytes: Uint8Array
): ExtractionResult {
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
  });

  const text = normalizeText(
    decoder.decode(bytes)
  );

  const limitedText = text.slice(
    0,
    MAX_EXTRACTED_CHARACTERS
  );

  return {
    pages: limitedText
      ? [
          {
            pageNumber: null,
            text: limitedText,
          },
        ]
      : [],

    pagesProcessed: 0,

    pagesTotal: null,

    partial:
      limitedText.length < text.length,
  };
}

// El tipo validado del documento decide qué lector se usa.
export async function extractDocumentText(
  bytes: Uint8Array,
  mimeType: string
): Promise<ExtractionResult> {
  if (mimeType === "application/pdf") {
    return extractPdf(bytes);
  }

  if (mimeType === "text/plain") {
    return extractTxt(bytes);
  }

  throw new Error(
    "Formato documental no compatible."
  );
}
