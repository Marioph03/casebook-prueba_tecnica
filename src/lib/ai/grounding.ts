import { modelResponseSchema, type AssistantAnswer, type AssistantSource, type RetrievedContext } from "./assistant-model";

function normalizedText(text: string) {
  return text.normalize("NFC").replace(/\s+/gu, " ").trim();
}

const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const datePattern = new RegExp(
  `\\b(?:([0-9]{4})-([0-9]{2})-([0-9]{2})|([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})|([0-9]{1,2}) de (${months.join("|")}) de ([0-9]{4}))\\b`,
  "gi",
);

// Compara fechas completas. La coincidencia de cifras por separado permite intercambiar el día y el mes.
function numericFacts(text: string) {
  const facts: string[] = [];
  const remainder = normalizedText(text).replace(datePattern, (date, isoYear, isoMonth, isoDay, slashDay, slashMonth, slashYear, spanishDay, spanishMonth, spanishYear) => {
    const year = Number(isoYear ?? slashYear ?? spanishYear);
    const month = Number(isoMonth ?? slashMonth ?? months.indexOf(String(spanishMonth).toLowerCase()) + 1);
    const day = Number(isoDay ?? slashDay ?? spanishDay);
    const checked = new Date(Date.UTC(year, month - 1, day));
    facts.push(checked.getUTCFullYear() === year && checked.getUTCMonth() === month - 1 && checked.getUTCDate() === day
      ? `date:${year}-${month}-${day}`
      : `invalid-date:${date}`);
    return " ";
  });
  return facts.concat(remainder.match(/\d+(?:[.,]\d+)*/g) ?? []);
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
    if (/^\d/.test(literal) && /\d[.,/-]$/.test(left)) continue;
    if (/\d$/.test(literal) && /^[.,/-]\d/.test(right)) continue;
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
    if (/\[S\d+\]/i.test(statement)) continue;
    const cited = new Set<string>();
    const quotedFacts = new Set<string>();
    const statementFacts = numericFacts(statement);

    const verified = evidence.every(({ sourceId, quote }) => {
      const source = sourcesById.get(sourceId);
      if (!source || !containsQuote(source.excerpt, quote)) return false;
      const indexedContent = sourceMaterial(source) === "indexed_document_excerpt";
      if ((scope === "document_content") !== indexedContent) return false;
      const facts = numericFacts(quote);
      if (quote.length < 8 && !facts.some((fact) => statementFacts.includes(fact))) return false;
      for (const fact of facts) quotedFacts.add(fact);
      cited.add(sourceId);
      return true;
    });

    if (!verified || statementFacts.some((fact) => !quotedFacts.has(fact))) continue;
    for (const id of cited) used.add(id);
    lines.push(statement + " " + [...cited].map((id) => "[" + id + "]").join(" "));
  }

  if (!lines.length) return null;
  const partial = lines.length < claims.length;
  if (status === "conflicting" && (partial || lines.length < 2 || used.size < 2)) return null;
  const heading = status === "conflicting" ? "Las fuentes discrepan sobre este punto.\n\n" : "";

  return {
    answer: heading + lines.join("\n\n"),
    insufficientInformation: false,
    sources: context.sources.filter(({ id }) => used.has(id)),
    warnings: partial
      ? [...context.warnings, "Solo se muestran las afirmaciones que se pudieron verificar con las fuentes."]
      : context.warnings,
  };
}
