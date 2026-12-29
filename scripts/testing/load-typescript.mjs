import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Carga los módulos reales en Node y sustituye solo las fronteras externas indicadas por cada prueba.
export function load(file, dependencies = {}) {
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
