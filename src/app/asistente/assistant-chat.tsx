// Organiza la conversación del asistente. Las preguntas informativas consultan las fuentes del despacho
// y las peticiones de creación se convierten en propuestas que debe resolver el usuario.

"use client";

import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
} from "react";

import {

  Plus,
  ArrowUp,
  BriefcaseBusiness,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

import { askAssistant } from "./actions";

import {
  proposeTask,
} from "./proposal-actions";

import {
  isTaskCreationRequest,
} from "@/lib/ai/task-proposal-model";

import {
  TaskProposalCard,
} from "./task-proposal-card";

import {
  AssistantMessage,
} from "./assistant-message";

import {
  AssistantWelcome,
} from "./assistant-welcome";

import type {
  ChatMessage,
  ChatCaseOption,
} from "@/lib/ai/chat-model";

import {
  inputClass,

} from "@/components/workspace/ui";

interface Props {
  cases: ChatCaseOption[];
  initialCaseId?: string;
  enabled: boolean;
}

export function AssistantChat({
  cases,
  initialCaseId = "",
  enabled,
}: Props) {
  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [question, setQuestion] =
    useState("");

  const [caseId, setCaseId] =
    useState(initialCaseId);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // Este identificador mantiene bloqueado el chat hasta que se confirme o se descarte la propuesta.
  const [pendingProposalId, setPendingProposalId] =
    useState<string | null>(null);

  const transcriptRef =
    useRef<HTMLDivElement>(null);

  const inputRef =
    useRef<HTMLTextAreaElement>(null);

  // El bloqueo en una referencia se aplica en el momento del clic, antes de que React vuelva a mostrar
  // el formulario.
  const requestLock = useRef(false);

  useEffect(() => {
    // Al llegar una respuesta se desplaza solo el historial. La página conserva su posición y
    // la animación respeta la preferencia del usuario.
    const transcript = transcriptRef.current;
    if (!transcript || !messages.length) return;

    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [messages, busy]);

  // Bloquea envíos solapados, añade el mensaje del usuario y dirige la petición a la consulta o a la
  // creación de una propuesta.
  async function sendQuestion(
    value: string
  ) {
    const content = value.trim();

    if (
      requestLock.current ||
      pendingProposalId ||
      !enabled ||
      content.length < 3 ||
      content.length > 1000
    ) {
      return;
    }

    // Una solicitud de creación requiere un expediente, porque la futura tarea debe quedar vinculada a
    // uno.
    const isCreation = isTaskCreationRequest(content);

    if (isCreation && !caseId) {
      setError(
        "Selecciona un expediente antes de crear una actuación."
      );
      return;
    }

    requestLock.current = true;

    setBusy(true);
    setError(null);
    setQuestion("");

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    try {
      if (isCreation) {
        const result = await proposeTask({
          question: content,
          caseId,
        });

        if (!result.success) {
          setError(result.error);
          setQuestion(content);
          return;
        }

        const proposalMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "proposal",
          content:
            "He preparado una propuesta de actuación. Revisa los datos antes de confirmar su creación.",
          createdAt: new Date().toISOString(),
          proposal: result.proposal,
        };

        // La respuesta pendiente es una tarjeta de revisión. La tarea se crea desde esa tarjeta si el
        // usuario la confirma.
        setPendingProposalId(result.proposal.id);
        setMessages((previous) => [
          ...previous,
          proposalMessage,
        ]);
        return;
      }

      // Las consultas ordinarias pueden limitarse al expediente o abarcar todo el despacho.
      const result = await askAssistant({
        question: content,
        caseId: caseId || null,
      });

      if (!result.success) {
        setError(result.error);
        setQuestion(content);
        return;
      }

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.data.answer,
        createdAt: new Date().toISOString(),
        response: result.data,
      };

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);
    } catch {
      setError(
        "No se pudo completar la solicitud. Inténtalo de nuevo."
      );

      setQuestion(content);
    } finally {
      // El bloqueo de la petición se libera aunque falle el servidor. El de propuesta se gestiona por
      // separado.
      requestLock.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    void sendQuestion(question);
  }

  // Solo se reinicia el historial cuando no hay una solicitud en curso ni una propuesta que todavía se
  // pueda resolver.
  function newConversation() {
    if (requestLock.current || pendingProposalId) {
      return;
    }

    if (
      messages.length > 0 &&
      !window.confirm(
        "¿Quieres iniciar una nueva conversación? Se borrarán los mensajes actuales."
      )
    ) {
      return;
    }

    setMessages([]);
    setQuestion("");
    setError(null);

    inputRef.current?.focus();
  }

  // Cambiar de expediente reinicia la conversación para que los mensajes no mezclen ámbitos de
  // consulta.
  function changeCase(value: string) {
    if (requestLock.current || pendingProposalId) {
      return;
    }

    if (
      messages.length > 0 &&
      !window.confirm(
        "Cambiar el expediente iniciará una nueva conversación. ¿Continuar?"
      )
    ) {
      return;
    }

    setCaseId(value);
    setMessages([]);
    setQuestion("");
    setError(null);
  }

  return (
    <section aria-labelledby="assistant-workspace" className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-app-border bg-app-background">
      {/* La cabecera indica el estado del asistente y permite elegir el ámbito de la conversación. */}

      <header className="border-b border-brand-border bg-brand-deep px-4 py-5 text-brand-foreground sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <h2 id="assistant-workspace" className="text-lg font-semibold">
                Mesa de consulta
              </h2>

              <p className="mt-1 flex items-center gap-1.5 text-xs text-brand-muted">
                <span
                  className={
                    "size-2 rounded-full " +
                    (enabled
                      ? "bg-emerald-500"
                      : "bg-neutral-400")
                  }
                />

                {enabled
                  ? "Asistente disponible"
                  : "Asistente desactivado"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={newConversation}
            disabled={busy || Boolean(pendingProposalId)}
            className="app-button border border-brand-border text-brand-foreground hover:bg-brand-hover disabled:opacity-50"
          >
            <Plus size={17} />

            Nueva conversación
          </button>
        </div>

        <div className="mt-5 grid gap-2 border-t border-brand-border pt-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-x-5">
          <label
            htmlFor="assistant-case"
            className="flex items-center gap-2 text-xs font-medium text-brand-muted"
          >
            <BriefcaseBusiness size={16} />

            Ámbito de consulta
          </label>

          <select
            id="assistant-case"
            aria-describedby="assistant-scope"
            value={caseId}
            onChange={(event) =>
              changeCase(event.target.value)
            }
            disabled={busy || Boolean(pendingProposalId)}
            className={
              inputClass +
              " min-w-0 flex-1 text-sm"
            }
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
          <p id="assistant-scope" className="text-xs text-brand-muted sm:col-start-2">
            {caseId ? "Consulta limitada al expediente seleccionado." : "Consulta general del despacho."}
          </p>
        </div>
      </header>

      {/* Las propuestas se muestran junto a las preguntas y respuestas del historial. */}

      <div
        ref={transcriptRef}
        role="log"
        aria-label="Conversación con Casebook AI"
        aria-live="polite"
        aria-relevant="additions"
        tabIndex={0}
        className={"min-h-64 flex-1 p-4 focus-visible:-outline-offset-2 sm:p-7 " + (messages.length ? "max-h-[65svh] overflow-y-auto" : "")}
      >
        {!enabled ? (
          <div className="mx-auto mt-20 max-w-md text-center">
            <AlertCircle
              size={38}
              className="mx-auto mb-4 text-app-subtle"
            />

            <h3 className="font-semibold">
              Asistente no disponible
            </h3>

            <p className="mt-2 text-sm text-app-subtle">
              La inteligencia artificial está
              desactivada o pendiente de configuración.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <AssistantWelcome
            caseSelected={Boolean(caseId)}
            onSuggestion={(value) => {
              setQuestion(value);
              inputRef.current?.focus();
            }}
          />
        ) : (
          <div className="mx-auto max-w-3xl divide-y divide-app-border">
            {messages.map((message) =>
              message.role === "proposal" ? (
                <article
                  key={message.id}
                  className="py-5"
                >
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-app-accent">Propuesta de Casebook AI</p>

                    <p className="text-sm leading-6">
                      {message.content}
                    </p>

                    <TaskProposalCard
                      proposal={message.proposal}
                      onResolved={() =>
                        setPendingProposalId((current) =>
                          current === message.proposal.id ? null : current
                        )
                      }
                    />
                  </div>
                </article>
              ) : (
                <AssistantMessage
                  key={message.id}
                  message={message}
                />
              )
            )}
          </div>
        )}

        {busy && (
          <div role="status" className="mx-auto mt-4 flex max-w-3xl items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface p-4">
              <LoaderCircle
                size={18}
                className="animate-spin text-app-accent"
              />

              <span className="text-sm text-app-subtle">
                Consultando las fuentes disponibles…
              </span>
            </div>
          </div>
        )}

      </div>

      {/* El formulario se bloquea mientras el usuario tenga una propuesta por resolver. */}

      <footer className="border-t border-app-border bg-app-surface p-4 sm:p-5">
        <div className="mx-auto max-w-3xl">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-lg bg-danger-surface p-3 text-sm text-danger-foreground"
            >
              <AlertCircle
                size={18}
                className="shrink-0"
              />

              {error}
            </div>
          )}

          {pendingProposalId && (
            <p role="status" className="mb-3 rounded-lg bg-warning-surface p-3 text-xs text-warning-foreground">
              Confirma o descarta la actuación
              propuesta antes de continuar.
            </p>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-app-input bg-app-background p-3 focus-within:ring-2 focus-within:ring-app-accent"
          >
            <textarea
              ref={inputRef}
              value={question}
              onChange={(event) =>
                setQuestion(event.target.value)
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();

                  void sendQuestion(question);
                }
              }}
              placeholder="Pregunta sobre tus expedientes, documentos o tareas..."
              aria-label="Escribe tu consulta"
              rows={3}
              maxLength={1000}
              disabled={busy || !enabled || Boolean(pendingProposalId)}
              className="w-full resize-none bg-transparent p-1 text-sm outline-none"
            />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-app-subtle">
                <span>
                  {question.length}/1000
                </span>
              </div>

              <button
                type="submit"
                aria-label="Enviar consulta"
                disabled={
                  busy ||
                  !enabled ||
                  Boolean(pendingProposalId) ||
                  question.trim().length < 3
                }
                className="grid size-10 place-items-center rounded-xl bg-brand-action text-brand-foreground transition-colors hover:bg-brand-hover disabled:opacity-40"
              >
                {busy ? (
                  <LoaderCircle
                    size={20}
                    className="animate-spin"
                  />
                ) : (
                  <ArrowUp size={21} />
                )}
              </button>
            </div>
          </form>

          <div className="mt-3 flex items-start justify-center gap-2 text-center text-[11px] leading-5 text-app-subtle">
            <ShieldCheck
              size={15}
              className="mt-0.5 shrink-0"
            />

            <p>
              Demo con proveedor externo de IA.
              Utiliza exclusivamente datos ficticios.
              Las respuestas requieren revisión profesional.
            </p>
          </div>
        </div>
      </footer>
    </section>
  );
}
