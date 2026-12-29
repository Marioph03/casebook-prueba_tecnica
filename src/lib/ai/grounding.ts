import { modelResponseSchema, type AssistantAnswer, type AssistantSource, type RetrievedContext } from "./assistant-model";

function normalizedText(text: string) {
  return text.normalize("NFC").replace(/\s+/gu, " ").trim();
}

function numbers(text: string) {
  return text.match(/\d+(?:[.,]\d+)*/g) ?? [];
}

function containsQuote(excerpt: string, quote: string) {
  const text = normalizedText(excerpt);
  const literal = normalizedText(quote);
  const word = /[\p{L}\p{N}]/u;

  for (let start = text.indexOf(literal); start !== -1; start = text.indexOf(literal, start + 1)) {
    const end = start + literal.length;
    const left = text.slice(0, start);
    const right = text.slice(end);
    if (word.test(literal[0]) && /[\p{L}\p{N}]$/u.test(left)) continue;
    if (word.test(literal.at(-1) ?? "") && /^[\p{L}\p{N}]/u.test(right)) continue;
    if (/^\d/.test(literal) && /\d[.,]$/.test(left)) continue;
    if (/\d$/.test(literal) && /^[.,]\d/.test(right)) continue;
    return true;
  }
  return false;
}

export function sourceMaterial(source: AssistantSource) {
  if (source.type !== "document") return "crm_record";
  return source.metadataOnly ? "document_metadata" : "indexed_document_excerpt";
}

export function buildGroundedAnswer(output: unknown, context: RetrievedContext): AssistantAnswer | null {
  const parsed = modelResponseSchema.safeParse(output);
  if (!parsed.success) return null;
  const { status, claims } = parsed.data;

  if (status === "insufficient") {
    if (claims.length) return null;
    return {
      answer: "Las fuentes disponibles no aportan evidencia suficiente para responder a esta consulta.",
      insufficientInformation: true,
      sources: [],
      warnings: context.warnings,
    };
  }

  if (!claims.length) return null;

  const sourcesById = new Map(context.sources.map((source) => [source.id, source]));
  const used = new Set<string>();
  const lines: string[] = [];

  for (const { statement, scope, evidence } of claims) {
    if (/\[S\d+\]/i.test(statement)) return null;
    const cited = new Set<string>();
    const quotedNumbers = new Set<string>();

    for (const { sourceId, quote } of evidence) {
      const source = sourcesById.get(sourceId);
      if (!source || !containsQuote(source.excerpt, quote)) return null;
      const indexedContent = sourceMaterial(source) === "indexed_document_excerpt";
      if ((scope === "document_content") !== indexedContent) return null;
      for (const number of numbers(quote)) quotedNumbers.add(number);
      cited.add(sourceId);
      used.add(sourceId);
    }

    // Impide que un identificador válido sirva para respaldar una cifra ausente del fragmento citado.
    if (numbers(statement).some((number) => !quotedNumbers.has(number))) return null;
    lines.push(statement + " " + [...cited].map((id) => "[" + id + "]").join(" "));
  }

  if (status === "conflicting" && (lines.length < 2 || used.size < 2)) return null;
  const heading = status === "conflicting" ? "Las fuentes discrepan sobre este punto.\n\n" : "";

  return {
    answer: heading + lines.join("\n\n"),
    insufficientInformation: false,
    sources: context.sources.filter(({ id }) => used.has(id)),
    warnings: context.warnings,
  };
}
