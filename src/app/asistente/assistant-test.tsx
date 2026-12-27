"use client";

import { useState } from "react";
import Link from "next/link";

import {
  Sparkles,
  LoaderCircle,
  FileText,
  AlertTriangle,
} from "lucide-react";

import { askAssistant } from "./actions";

import {
  type AssistantAnswer,
} from "@/lib/ai/assistant-model";

import {
  inputClass,
  panelClass,
  primaryClass,
} from "@/components/workspace/ui";

interface CaseOption {
  id: string;
  reference: string;
  title: string;
}

interface Props {
  cases: CaseOption[];
}

export function AssistantTest({
  cases,
}: Props) {
  const [question, setQuestion] =
    useState("");

  const [caseId, setCaseId] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [answer, setAnswer] =
    useState<AssistantAnswer | null>(null);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError(null);
    setAnswer(null);

    try {
      const result = await askAssistant({
        question,
        caseId: caseId || null,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setAnswer(result.data);
    } catch {
      setError(
        "No se pudo completar la consulta."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className={panelClass + " space-y-5 p-6"}
      >
        <div>
          <label
            htmlFor="case"
            className="mb-2 block text-sm font-medium"
          >
            Ámbito de consulta
          </label>

          <select
            id="case"
            value={caseId}
            onChange={(event) =>
              setCaseId(event.target.value)
            }
            className={inputClass + " w-full"}
            disabled={busy}
          >
            <option value="">
              Todo el despacho
            </option>

            {cases.map((item) => (
              <option
                key={item.id}
                value={item.id}
              >
                {item.reference} — {item.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="question"
            className="mb-2 block text-sm font-medium"
          >
            Consulta
          </label>

          <textarea
            id="question"
            value={question}
            onChange={(event) =>
              setQuestion(event.target.value)
            }
            placeholder="¿Qué información tenemos sobre este expediente?"
            rows={5}
            minLength={3}
            maxLength={1000}
            required
            disabled={busy}
            className="w-full resize-y rounded-lg border border-[#dce4da] p-3 text-sm outline-none focus:border-[#20563e]"
          />

          <p className="mt-1 text-right text-xs text-[#63756b]">
            {question.length}/1000
          </p>
        </div>

        <p className="text-xs leading-5 text-[#63756b]">
          Esta demostración utiliza un proveedor
          externo de inteligencia artificial.
          Introduce exclusivamente datos ficticios.
        </p>

        <button
          type="submit"
          disabled={
            busy ||
            question.trim().length < 3
          }
          className={primaryClass}
        >
          {busy ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Sparkles size={18} />
          )}

          {busy
            ? "Analizando información..."
            : "Consultar asistente"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {answer && (
        <section
          className={panelClass + " space-y-5 p-6"}
          aria-live="polite"
        >
          <div className="flex items-center gap-2">
            <Sparkles
              size={22}
              className="text-[#20563e]"
            />

            <h2 className="font-semibold">
              Respuesta de LexDesk AI
            </h2>
          </div>

          {answer.insufficientInformation && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle
                size={18}
                className="shrink-0"
              />

              Información insuficiente
              o no verificable.
            </div>
          )}

          <p className="whitespace-pre-wrap break-words text-sm leading-7">
            {answer.answer}
          </p>

          {answer.sources.length > 0 && (
            <div className="space-y-3 border-t border-[#e0e6df] pt-5">
              <h3 className="text-sm font-semibold">
                Fuentes consultadas
              </h3>

              {answer.sources.map((source) => (
                <article
                  key={source.id}
                  className="rounded-lg border border-[#dce4da] p-4"
                >
                  <div className="flex items-start gap-3">
                    <FileText
                      size={20}
                      className="shrink-0 text-[#20563e]"
                    />

                    <div className="min-w-0 flex-1">
                      <Link
                        href={source.href}
                        className="break-words text-sm font-medium text-[#20563e] hover:underline"
                      >
                        [{source.id}] {source.title}
                      </Link>

                      {source.pageNumber !== null && (
                        <p className="mt-1 text-xs text-[#63756b]">
                          Página {source.pageNumber}
                        </p>
                      )}

                      <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-[#63756b]">
                        {source.excerpt.slice(0, 350)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {answer.warnings.length > 0 && (
            <div className="space-y-2 rounded-lg bg-amber-50 p-4">
              {answer.warnings.map((warning) => (
                <p
                  key={warning}
                  className="text-xs text-amber-800"
                >
                  {warning}
                </p>
              ))}
            </div>
          )}

          <p className="border-t border-[#e0e6df] pt-4 text-xs text-[#63756b]">
            Respuesta generada por inteligencia
            artificial. Requiere revisión profesional.
          </p>
        </section>
      )}
    </div>
  );
}