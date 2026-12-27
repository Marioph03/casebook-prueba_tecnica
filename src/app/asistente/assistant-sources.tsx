"use client";

import { useState } from "react";
import Link from "next/link";

import {
  FileText,
  BriefcaseBusiness,
  CalendarDays,
  ArrowUpRight,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";

import type {
  AssistantSource,
} from "@/lib/ai/assistant-model";

const sourceIcons = {
  document: FileText,
  case: BriefcaseBusiness,
  task: CalendarDays,
};

const sourceLabels = {
  document: "Documento",
  case: "Expediente",
  task: "Actuación",
};

interface Props {
  sources: AssistantSource[];
  messageId: string;
}

export function AssistantSources({
  sources,
  messageId,
}: Props) {
  const [expanded, setExpanded] =
    useState<string[]>([]);

  function toggleSource(id: string) {
    setExpanded((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  if (!sources.length) return null;

  return (
    <section className="mt-5 space-y-2">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#63756b]">
        Fuentes consultadas ({sources.length})
      </h3>

      {sources.map((source) => {
        const Icon = sourceIcons[source.type];

        const isExpanded =
          expanded.includes(source.id);

        const excerptId =
          `${messageId}-${source.id}-excerpt`;

        return (
          <article
            key={source.id}
            id={`${messageId}-${source.id}`}
            className="scroll-mt-6 rounded-xl border border-[#dce4da] bg-white"
          >
            <div className="flex items-center gap-3 p-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#20563e]">
                <Icon size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <Link
                  href={source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-words text-sm font-medium text-[#20563e] hover:underline"
                >
                  [{source.id}] {source.title}
                </Link>

                <p className="mt-1 text-xs text-[#63756b]">
                  {sourceLabels[source.type]}

                  {source.pageNumber !== null &&
                    ` · Página ${source.pageNumber}`}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  toggleSource(source.id)
                }
                aria-label="Mostrar u ocultar fragmento"
                aria-expanded={isExpanded}
                aria-controls={excerptId}
                className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-neutral-100"
              >
                <ChevronDown
                  size={17}
                  className={
                    "transition-transform " +
                    (isExpanded
                      ? "rotate-180"
                      : "")
                  }
                />
              </button>

              <Link
                href={source.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir ${source.title}`}
                className="text-[#63756b] hover:text-[#20563e]"
              >
                <ArrowUpRight size={17} />
              </Link>
            </div>

            {isExpanded && (
              <div
                id={excerptId}
                className="border-t border-[#e0e6df] p-4"
              >
                <p className="mb-2 text-xs font-medium text-[#63756b]">
                  Fragmento recuperado
                </p>

                <p className="whitespace-pre-wrap break-words text-xs leading-6">
                  {source.excerpt}
                </p>
              </div>
            )}

            {source.partial && (
              <div className="flex items-center gap-2 border-t border-[#e0e6df] px-3 py-2 text-xs text-amber-700">
                <AlertTriangle size={14} />

                Documento parcialmente indexado
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}