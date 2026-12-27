"use client";

import { useState } from "react";

import {
  Sparkles,
  UserRound,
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
              className="mx-0.5 inline-flex rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-[#20563e] hover:bg-emerald-200"
            >
              {match[1]}
            </a>
          );
        }

        return part;
      });
  }

  return (
    <article
      className={
        "flex items-start gap-3 " +
        (isUser
          ? "flex-row-reverse"
          : "")
      }
    >
      <div
        className={
          "grid size-9 shrink-0 place-items-center rounded-xl " +
          (isUser
            ? "bg-[#e0e6df] text-[#20563e]"
            : "bg-[#20563e] text-white")
        }
      >
        {isUser ? (
          <UserRound size={19} />
        ) : (
          <Sparkles size={19} />
        )}
      </div>

      <div
        className={
          "min-w-0 " +
          (isUser
            ? "max-w-[85%]"
            : "flex-1")
        }
      >
        <div
          className={
            "mb-2 flex items-center gap-2 " +
            (isUser
              ? "justify-end"
              : "")
          }
        >
          <span className="text-xs font-semibold">
            {isUser ? "Tú" : "LexDesk AI"}
          </span>

          <time
            dateTime={message.createdAt}
            className="text-[11px] text-[#63756b]"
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
        </div>

        <div
          className={
            "rounded-2xl p-4 " +
            (isUser
              ? "rounded-tr-sm bg-[#20563e] text-white"
              : "rounded-tl-sm border border-[#dce4da] bg-white")
          }
        >
          {message.role === "assistant" &&
            message.response.insufficientInformation && (
              <div className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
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
                <div className="mt-4 space-y-2 rounded-lg bg-amber-50 p-3">
                  {message.response.warnings.map(
                    (warning) => (
                      <p
                        key={warning}
                        className="text-xs leading-5 text-amber-800"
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

        {!isUser && (
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={copyMessage}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[#63756b] hover:bg-neutral-100"
            >
              {copied ? (
                <Check size={14} />
              ) : (
                <Copy size={14} />
              )}

              {copied ? "Copiado" : "Copiar"}
            </button>

            <span className="text-[11px] text-[#63756b]">
              Generado por IA
            </span>

            {copyError && (
              <span
                role="alert"
                className="text-xs text-red-700"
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
