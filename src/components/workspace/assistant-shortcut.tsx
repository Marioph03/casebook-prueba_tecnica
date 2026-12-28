// Presenta en Inicio un acceso directo al asistente y explica qué información se puede consultar desde
// allí.

import Link from "next/link";

import {
  Sparkles,
  ArrowRight,
} from "lucide-react";

export function AssistantShortcut() {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#20563e] p-6 text-white sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 size-52 rounded-full border-[30px] border-white/5"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 right-20 size-48 rounded-full border-[25px] border-white/5"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium text-emerald-100">
            <Sparkles size={17} />

            INTELIGENCIA ARTIFICIAL
          </div>

          <h2 className="text-2xl font-semibold">
            Conoce LexDesk AI
          </h2>

          <p className="mt-2 text-sm leading-6 text-emerald-50/80">
            Consulta tus documentos, resume
            expedientes y revisa actuaciones
            pendientes con respuestas respaldadas
            por las fuentes de tu despacho.
          </p>
        </div>

        <Link
          href="/asistente"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-app-surface px-5 py-3 text-sm font-semibold text-app-accent transition-colors hover:bg-success-surface"
        >
          Abrir asistente

          <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  );
}