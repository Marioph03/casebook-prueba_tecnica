// Acceso directo al asistente desde Inicio, junto a las herramientas del despacho.

import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { panelClass } from "./ui";

export function AssistantShortcut() {
  return (
    <section aria-labelledby="dashboard-assistant-heading" className={panelClass + " flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3.5"}>
      <div className="min-w-0">
        <h2 id="dashboard-assistant-heading" className="flex items-center gap-2 text-sm font-medium">
          <Sparkles size={16} aria-hidden="true" className="text-app-accent" />
          Casebook AI
        </h2>
        <p className="mt-1 text-xs leading-5 text-app-subtle">Consulta documentos, expedientes y tareas de tu despacho.</p>
      </div>
      <Link href="/asistente" className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-app-accent hover:underline">
        Abrir asistente <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}
