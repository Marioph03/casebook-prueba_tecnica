// Reúne las reglas de ESLint que se aplican al código de Next.js y TypeScript. Las rutas generadas se
// excluyen porque sus archivos se reconstruyen automáticamente.

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// La revisión combina las reglas de Next.js y TypeScript para detectar problemas antes de compilar.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Dejamos fuera los archivos que produce la compilación, incluidos los tipos generados por Next.js.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
