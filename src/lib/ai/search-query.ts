const stopWords = new Set([
  "que",
  "qué",
  "cual",
  "cuál",
  "cuales",
  "cuáles",
  "como",
  "cómo",
  "cuando",
  "cuándo",
  "donde",
  "dónde",
  "quien",
  "quién",
  "sobre",
  "para",
  "desde",
  "hasta",
  "entre",
  "este",
  "esta",
  "estos",
  "estas",
  "tiene",
  "tenemos",
  "puedes",
  "podrias",
  "podrías",
  "dime",
  "explica",
  "establece",
  "hacer",
  "quiero",
  "necesito",
  "informacion",
  "información",
  "los",
  "las",
  "del",
  "por",
  "con",
  "una",
  "uno",
  "unos",
  "unas",
  "hay",
  "son",
  "sus",
  "mis",
  "mas",
  "más",
]);

export function buildSearchQuery(
  question: string
): string {
  const words =
    question
      .toLocaleLowerCase("es-ES")
      .match(/[\p{L}\p{N}]+/gu) ?? [];

  const terms = [
    ...new Set(
      words.filter(
        (word) =>
          word.length >= 3 &&
          !stopWords.has(word)
      )
    ),
  ].slice(0, 12);

  return terms.join(" OR ");
}