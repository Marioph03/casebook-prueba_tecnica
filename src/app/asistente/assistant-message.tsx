// Presenta los mensajes del usuario y las respuestas del asistente. Las citas de una respuesta enlazan
// con las fuentes que el servidor validó.

"use client";

import { useState } from "react";

import {


  Copy,
  Check,
  AlertTriangle,
} from "lucide-react";

import type {
  ChatMessage,
} from "@/lib/ai/chat-model";

import {
  AssistantSources,
} from "./assistant-sources";

interface Props {
  message: Exclude<
    ChatMessage,
    { role: "proposal" }
  >;
}

export function AssistantMessage({
  message,
}: Props) {
  const [copied, setCopied] =
    useState(false);

  const [copyError, setCopyError] =
    useState(false);

  const isUser = message.role === "user";

  // Copia el contenido en texto plano y avisa si el navegador no concede acceso al portapapeles.
  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(
        message.content
      );

      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }

  // Convierte en enlaces únicamente los identificadores de cita que aparecen en la lista de fuentes
  // validadas.
  function renderContent() {
    if (message.role !== "assistant") {
      return message.content;
    }

    const validIds = new Set(
      message.response.sources.map(
        (source) => source.id
      )
    );

    return message.content
      .split(/(\[S\d+\])/g)
      .map((part, index) => {
        const match =
          part.match(/^\[(S\d+)\]$/);

        if (
          match &&
          validIds.has(match[1])
        ) {
          return (
            <a
              key={index}
              href={`#${message.id}-${match[1]}`}
              className="mx-0.5 inline-flex rounded bg-success-emphasis px-1.5 py-0.5 text-xs font-semibold text-app-accent hover:bg-success-emphasis"
            >
              {match[1]}
            </a>
          );
        }

        return part;
      });
  }

  return (
    <article className="py-5 first:pt-0">
      <div className="min-w-0">
        <header className="mb-3 flex items-center gap-3">
          <span className="text-xs font-semibold">
            {isUser ? "Tu consulta" : "Respuesta de Casebook AI"}
          </span>

          <time
            dateTime={message.createdAt}
            className="text-[11px] text-app-subtle"
          >
            {new Intl.DateTimeFormat(
              "es-ES",
              {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Madrid",
              }
            ).format(
              new Date(message.createdAt)
            )}
          </time>
        </header>

        <div className={isUser ? "border-l-2 border-app-input pl-3 sm:pl-4" : "rounded-lg border border-app-border bg-app-surface p-3 sm:p-5"}>
          {message.role === "assistant" &&
            message.response.insufficientInformation && (
              <div className="mb-4 flex items-start gap-2 rounded-lg bg-warning-surface p-3 text-xs leading-5 text-warning-foreground">
                <AlertTriangle
                  size={17}
                  className="shrink-0"
                />

                Información insuficiente
                o no verificable.
              </div>
            )}

          <div className="whitespace-pre-wrap break-words text-sm leading-7">
            {renderContent()}
          </div>

          {message.role === "assistant" && (
            <>
              <AssistantSources
                sources={
                  message.response.sources
                }
                messageId={message.id}
              />

              {message.response.warnings.length > 0 && (
                <div className="mt-4 space-y-2 rounded-lg bg-warning-surface p-3">
                  {message.response.warnings.map(
                    (warning) => (
                      <p
                        key={warning}
                        className="text-xs leading-5 text-warning-foreground"
                      >
                        {warning}
                      </p>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {message.role === "assistant" && (
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={copyMessage}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-app-subtle hover:bg-app-muted"
            >
              {copied ? (
                <Check size={14} />
              ) : (
                <Copy size={14} />
              )}

              {copied ? "Copiado" : "Copiar"}
            </button>

            <span className="text-[11px] text-app-subtle">
              {message.response.mode === "records" ? "Datos del expediente" : "Generado por IA"}
            </span>

            {copyError && (
              <span
                role="alert"
                className="text-xs text-danger-foreground"
              >
                No se pudo copiar.
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
