// Estas pruebas cubren la preparación de la consulta y el orden visible. La relevancia y los
// permisos reales se comprueban en el script SQL.
import assert from "node:assert/strict";
import test from "node:test";
import { load } from "./testing/load-typescript.mjs";

const { groupSearchResults, normalizeSearchQuery, searchResultHref } = load("src/lib/search/model.ts");

test("normaliza espacios y Unicode conservando la consulta original", () => {
  assert.equal(normalizeSearchQuery("  ALICIA\t  Robles\n"), "ALICIA Robles");
  assert.equal(normalizeSearchQuery(" Garci\u0301a  "), "García");
  assert.equal(normalizeSearchQuery("  %_ \" (  "), '%_ " (');
});

test("agrupa los resultados y conserva el orden de relevancia de PostgreSQL", () => {
  const first = { kind: "client", id: "1", title: "Daniel", city: null, type: "individual", status: "active" };
  const second = { ...first, id: "2", title: "Daniel Romero" };
  const linked = { kind: "case", id: "1", title: "Despido", reference: "EXP-01", client: "Daniel", jurisdiction: "labor", status: "closed" };

  assert.deepEqual(groupSearchResults([first, linked, second]), {
    client: [first, second],
    case: [linked],
    document: [],
  });
  assert.equal(searchResultHref(linked), "/expedientes/1");
});
