"use client";

import {
  Sparkles,
  FileSearch,
  ListTodo,
  CalendarDays,
  Search,
  ArrowUpRight,
} from "lucide-react";

import {
  generalSuggestions,
  caseSuggestions,
} from "@/lib/ai/chat-model";

const suggestionIcons = {
  documents: FileSearch,
  tasks: ListTodo,
  calendar: CalendarDays,
  search: Search,
};

interface Props {
  caseSelected: boolean;
  onSuggestion: (question: string) => void;
}

export function AssistantWelcome({
  caseSelected,
  onSuggestion,
}: Props) {
  const suggestions = caseSelected
    ? caseSuggestions
    : generalSuggestions;

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-2 py-10 sm:py-16">
      <div className="mb-6 grid size-20 place-items-center rounded-3xl bg-[#20563e] text-white shadow-lg">
        <Sparkles size={38} />
      </div>

      <h2 className="text-center text-2xl font-semibold sm:text-3xl">
        ¿En qué puedo ayudarte?
      </h2>

      <p className="mt-3 max-w-lg text-center text-sm leading-6 text-[#63756b]">
        Consulta documentación, revisa
        expedientes y organiza tus actuaciones
        con el asistente inteligente de LexDesk.
      </p>

      <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
        {suggestions.map((suggestion) => {
          const Icon =
            suggestionIcons[suggestion.icon];

          return (
            <button
              key={suggestion.title}
              type="button"
              onClick={() =>
                onSuggestion(
                  suggestion.question
                )
              }
              className="group rounded-xl border border-[#dce4da] bg-white p-4 text-left transition-colors hover:border-[#20563e] hover:bg-emerald-50/50"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="grid size-10 place-items-center rounded-lg bg-emerald-50 text-[#20563e]">
                  <Icon size={21} />
                </div>

                <ArrowUpRight
                  size={16}
                  className="text-[#63756b] group-hover:text-[#20563e]"
                />
              </div>

              <h3 className="text-sm font-semibold">
                {suggestion.title}
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#63756b]">
                {suggestion.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}