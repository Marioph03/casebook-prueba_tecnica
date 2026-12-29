import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Ejecutamos los módulos reales, con las dependencias de Next.js y Supabase sustituidas en la prueba.
function load(file, dependencies = {}) {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  Function("exports", "require", outputText)(exports, (name) => {
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    if (name.startsWith("@/")) return load(resolve("src", name.slice(2) + ".ts"), dependencies);
    if (name.startsWith(".")) return load(resolve(dirname(file), name + ".ts"), dependencies);
    return require(name);
  });
  return exports;
}

const { readTaskFilters } = load("src/lib/tasks/filters.ts");
const { validateDocumentBytes } = load("src/lib/documents/validation.ts", { "server-only": {} });
const id = "550e8400-e29b-41d4-a716-446655440000";
const textBytes = Buffer.from("Documento ficticio de prueba.");
const defaults = { caseId: "", q: "", status: "", priority: "", type: "", overdueOnly: false, page: 1 };

for (const [url, expected] of [
  ["/tareas", {}],
  ["/tareas?q=contrato", { q: "contrato" }],
  ["/tareas?q=", {}],
  ["/tareas?q=contrato&q=reunion", {}],
  ["/tareas?status=pending&status=completed&priority=unknown&type=__proto__", {}],
  ["/tareas?page=2&page=4", {}],
  ["/tareas?page=2abc", {}],
  ["/tareas?page=-2", {}],
  ["/tareas?case=no-es-uuid", {}],
  ["/tareas?case=" + id + "&case=no-es-uuid", {}],
  ["/tareas?case=" + id + "&q=contrato&status=pending&priority=high&type=meeting&overdue=yes&page=2",
    { caseId: id, q: "contrato", status: "pending", priority: "high", type: "meeting", overdueOnly: true, page: 2 }],
]) {
  test("normaliza " + url, () => {
    const search = new URL(url, "http://localhost").searchParams;
    const params = Object.fromEntries([...new Set(search.keys())].map((key) => {
      const values = search.getAll(key);
      return [key, values.length === 1 ? values[0] : values];
    }));
    assert.deepEqual(readTaskFilters(params), { ...defaults, ...expected });
  });
}

function documentFixture({
  bytes = textBytes, mime = "text/plain", owner = "user", org = "org", exists = true,
  beforeWrite = () => {}, beforeRead = () => {}, updateError = null, duplicate = false,
} = {}) {
  const document = {
    id, org_id: org, created_by: owner, client_id: "client", case_id: "case",
    storage_key: "test/document", storage_status: "pending", mime_type: mime,
    size_bytes: bytes.length, sha256: null,
  };
  const writes = [];
  const removals = [];
  let downloadCount = 0;
  const storage = {
    from: () => ({
      download: async () => {
        downloadCount++;
        return { data: new Blob([bytes]), error: null };
      },
      remove: async (keys) => removals.push(...keys),
    }),
  };
  const client = {
    storage,
    from(table) {
      const filters = [];
      let payload;
      const query = {
        select: () => query,
        eq: (key, value) => (filters.push([key, value]), query),
        neq: () => query,
        update: (value) => { payload = value; return query; },
        limit: () => Promise.resolve({ data: duplicate ? [{ id: "another-document" }] : [], error: null }),
        async maybeSingle() {
          if (table === "memberships") return { data: { user_id: "user" }, error: null };
          if (payload) {
            await beforeWrite(payload.storage_status, document);
            if (updateError) return { data: null, error: updateError };
          } else {
            await beforeRead(filters, document);
          }
          const matches = exists && filters.every(([key, value]) => document[key] === value);
          if (!matches) return { data: null, error: null };
          if (payload) {
            writes.push(payload.storage_status);
            Object.assign(document, payload);
          }
          return { data: { ...document }, error: null };
        },
      };
      return query;
    },
  };
  const actions = load("src/app/documentos/actions.ts", {
    "server-only": {},
    "next/cache": { revalidatePath: () => {} },
    "@/lib/auth/workspace": { requireWorkspace: async () => ({
      supabase: client, workspace: { userId: "user", orgId: "org" },
    }) },
    "@/lib/supabase/admin": { createAdminClient: () => client },
  });
  return { ...actions, document, writes, removals, downloads: () => downloadCount };
}

for (const [format, bytes, mime] of [
  ["PDF", readFileSync("demo/documents/01-comunicacion-despido.pdf"), "application/pdf"],
  ["TXT", textBytes, "text/plain"],
]) {
  test("finaliza " + format + " y reconoce una segunda solicitud", async () => {
    const f = documentFixture({ bytes, mime });
    assert.deepEqual(await f.finalizeDocument(id), { success: true, id, duplicate: false });
    assert.deepEqual(await f.finalizeDocument(id), { success: true, id, duplicate: false });
    assert.equal(f.document.sha256, validateDocumentBytes(bytes, mime, bytes.length).sha256);
    assert.deepEqual(f.writes, ["stored"]);
    assert.equal(f.downloads(), 1);
  });
}

test("dos finalizaciones simultáneas conservan el aviso y guardan una sola vez", async () => {
  let arrive = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const f = documentFixture({ duplicate: true, beforeWrite: async () => {
    if (++arrive === 2) release();
    await gate;
  } });
  const results = await Promise.all([f.finalizeDocument(id), f.finalizeDocument(id)]);
  assert.deepEqual(results, Array(2).fill({ success: true, id, duplicate: true }));
  assert.deepEqual(f.writes, ["stored"]);
  assert.deepEqual(f.removals, []);
});

for (const [name, fixture] of [["ajena", { owner: "otro" }], ["otro despacho", { org: "otro" }], ["inexistente", { exists: false }]]) {
  test("rechaza una reserva " + name, async () => {
    const f = documentFixture(fixture);
    assert.equal((await f.finalizeDocument(id)).success, false);
    assert.equal(f.downloads(), 0);
    assert.deepEqual(f.writes, []);
  });
}

test("rechaza bytes inválidos y limpia la reserva fallida", async () => {
  const f = documentFixture({ bytes: Buffer.from([255]), mime: "text/plain" });
  assert.equal((await f.finalizeDocument(id)).success, false);
  assert.deepEqual(f.writes, ["error"]);
  assert.deepEqual(f.removals, [f.document.storage_key]);
});

test("una huella diferente y un error de actualización nunca se convierten en éxito", async () => {
  const beforeWrite = (_, doc) => { doc.storage_status = "stored"; doc.sha256 = "d".repeat(64); };
  const f = documentFixture({ beforeWrite });
  assert.equal((await f.finalizeDocument(id)).success, false);

  const sha256 = validateDocumentBytes(textBytes, "text/plain", textBytes.length).sha256;
  const denied = documentFixture({ updateError: { message: "permission denied" },
    beforeWrite: (_, doc) => { doc.storage_status = "stored"; doc.sha256 = sha256; },
  });
  assert.equal((await denied.finalizeDocument(id)).success, false);
});

for (const winner of ["stored", "error"]) {
  test("finalización y descarte simultáneos con estado ganador " + winner, async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const f = documentFixture({
      beforeWrite: async (status) => { if (status !== winner) await gate; },
    });
    const finalization = f.finalizeDocument(id);
    const discard = f.failDocumentUpload(id);
    if (winner === "stored") await finalization;
    else await discard;
    release();
    const [result] = await Promise.all([finalization, discard]);
    assert.equal(result.success, winner === "stored");
    assert.deepEqual(f.writes, [winner]);
    assert.deepEqual(f.removals, winner === "error" ? [f.document.storage_key] : []);
  });
}
