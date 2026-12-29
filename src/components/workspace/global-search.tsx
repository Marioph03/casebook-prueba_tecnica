// El buscador se abre desde cualquier pantalla privada y envía la consulta cuando el usuario hace
// una pausa al escribir.
"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowUpRight, BriefcaseBusiness, FileText, LoaderCircle, Search, UsersRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { caseStatusLabels, jurisdictionLabels } from "@/lib/cases/model";
import { clientStatusLabels, clientTypeLabels } from "@/lib/clients/model";
import { documentCategoryLabels } from "@/lib/documents/model";
import {
  groupSearchResults,
  maximumSearchLength,
  minimumSearchLength,
  normalizeSearchQuery,
  searchCategories,
  searchGroups,
  searchResultHref,
  type SearchCategory,
  type SearchResult,
} from "@/lib/search/model";

// La lista visual y el recorrido con flechas siguen el mismo orden de categorías.
const groupOrder = ["client", "case", "document"] as const;
const icons = { client: UsersRound, case: BriefcaseBusiness, document: FileText };

function resultDetails(result: SearchResult) {
  switch (result.kind) {
    case "client":
      return [clientTypeLabels[result.type], result.city, clientStatusLabels[result.status]];
    case "case":
      return [result.client, jurisdictionLabels[result.jurisdiction], caseStatusLabels[result.status]];
    case "document":
      return [
        result.client,
        result.reference,
        documentCategoryLabels[result.category],
        result.readingStatus === "partial" ? "Lectura parcial" : null,
      ];
  }
}

function optionId(result: SearchResult) {
  return "global-search-" + result.kind + "-" + result.id;
}

type SearchResponse = { results: SearchResult[] } | { error: string };

export function GlobalSearch() {
  const router = useRouter();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [category, setCategory] = useState<SearchCategory>("all");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const query = normalizeSearchQuery(value);
  const canSearch = query.length >= minimumSearchLength;
  const groups = groupSearchResults(response && "results" in response ? response.results : []);
  const options = groupOrder.flatMap<SearchResult>((kind) => groups[kind]);
  const active = options[activeIndex];
  const loading = open && canSearch && response === null;

  // Al abrir con el botón guardamos dónde devolver el foco. Al cerrar limpiamos también los filtros
  // para que la siguiente búsqueda empiece vacía.
  function changeOpen(nextOpen: boolean) {
    if (nextOpen) {
      previousFocus.current = trigger.current;
    } else {
      setValue("");
      setCategory("all");
      resetResults();
    }

    setOpen(nextOpen);
  }

  useEffect(() => {
    // El atajo funciona desde toda la pantalla. Si el diálogo ya está abierto, devuelve el foco
    // al campo sin borrar lo que se estaba escribiendo.
    function openWithShortcut(event: globalThis.KeyboardEvent) {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey ||
          event.key.toLowerCase() !== "k" || event.isComposing) return;

      event.preventDefault();
      if (open) {
        input.current?.focus();
        return;
      }

      previousFocus.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      setOpen(true);
    }

    window.addEventListener("keydown", openWithShortcut);
    return () => window.removeEventListener("keydown", openWithShortcut);
  }, [open]);

  useEffect(() => {
    if (!open || !canSearch) return;

    // Cancelamos también el temporizador si el usuario sigue escribiendo o cierra la ventana.
    const request = new AbortController();
    activeRequest.current = request;
    // La pausa de 300 ms evita una petición por cada tecla. Solo la petición activa puede publicar
    // un resultado o un error.
    const timer = window.setTimeout(async () => {
      try {
        const result = await fetch("/api/busqueda", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ query, category }),
          signal: request.signal,
        });
        const data = await result.json() as SearchResponse;
        if (!request.signal.aborted) setResponse(data);
      } catch {
        if (!request.signal.aborted) {
          setResponse({ error: "No se pudo completar la búsqueda. Inténtalo de nuevo." });
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      request.abort();
      if (activeRequest.current === request) activeRequest.current = null;
    };
  }, [open, canSearch, query, category, attempt]);

  // Se cancela de inmediato la búsqueda anterior cuando cambian los filtros o el texto útil.
  function resetResults() {
    activeRequest.current?.abort();
    setResponse(null);
    setActiveIndex(0);
  }

  // El foco permanece en el campo para que se pueda seguir escribiendo. Las flechas mueven la
  // selección entre grupos y Enter abre la ficha marcada.
  function handleInputKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !options.length) return;

    if (event.key === "Enter" && active) {
      event.preventDefault();
      changeOpen(false);
      router.push(searchResultHref(active));
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = (activeIndex + direction + options.length) % options.length;
      setActiveIndex(next);
      document.getElementById(optionId(options[next]))?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger
        ref={trigger}
        aria-label="Buscar cliente, expediente o documento"
        aria-keyshortcuts="Control+k Meta+k"
        className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-md border border-app-input bg-app-background px-2.5 text-sm text-app-secondary hover:bg-app-muted sm:px-3"
      >
        <Search size={17} aria-hidden="true" />
        <span className="hidden lg:inline">Buscar cliente, expediente o documento...</span>
        <span className="hidden sm:inline lg:hidden">Buscar</span>
        <kbd aria-hidden="true" className="hidden rounded border border-app-border px-1.5 py-0.5 text-xs text-app-subtle xl:inline">Ctrl / ⌘ K</kbd>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:px-6 sm:pt-[10dvh]">
          <Dialog.Popup
            initialFocus={input}
            finalFocus={() => {
              const prior = previousFocus.current;
              return prior?.isConnected && prior !== document.body ? prior : trigger.current;
            }}
            className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[42rem] flex-col overflow-hidden rounded-xl border border-app-border bg-app-surface text-app-foreground sm:max-h-[82dvh]"
          >
            <header className="flex items-center justify-between gap-3 border-b border-brand-border bg-brand-deep px-4 py-2 text-brand-foreground sm:px-5">
              <Dialog.Title className="text-sm font-semibold">Búsqueda global</Dialog.Title>
              <Dialog.Description className="sr-only">
                Busca en tu despacho. Usa las flechas para seleccionar un resultado y pulsa Enter para abrirlo.
              </Dialog.Description>
              <Dialog.Close aria-label="Cerrar búsqueda" className="grid size-10 place-items-center rounded-md hover:bg-brand-hover focus-visible:outline-brand-gold">
                <X size={19} aria-hidden="true" />
              </Dialog.Close>
            </header>

            <div className="space-y-3 border-b border-app-border px-4 py-4 sm:px-5">
              <div className="flex items-center gap-2.5 rounded-md border border-app-input bg-app-background px-3 focus-within:ring-2 focus-within:ring-app-accent">
                <Search size={19} className="shrink-0 text-app-accent" aria-hidden="true" />
                <input
                  ref={input}
                  role="combobox"
                  aria-label="Buscar cliente, expediente o documento"
                  aria-autocomplete="list"
                  aria-expanded={options.length > 0}
                  aria-controls={options.length ? "global-search-results" : undefined}
                  aria-activedescendant={active ? optionId(active) : undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={maximumSearchLength}
                  placeholder="Nombre, referencia o contenido…"
                  value={value}
                  onChange={(event) => {
                    if (normalizeSearchQuery(event.target.value) !== query) resetResults();
                    setValue(event.target.value);
                  }}
                  onKeyDown={handleInputKey}
                  className="min-h-12 min-w-0 flex-1 bg-transparent text-base placeholder:text-app-subtle focus-visible:outline-none"
                />
              </div>

              <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap gap-1.5">
                {searchCategories.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={kind === category}
                    onClick={() => {
                      if (kind === category) return;
                      resetResults();
                      setCategory(kind);
                    }}
                    className={"min-h-9 rounded-md border px-2.5 text-xs font-medium sm:px-3 " +
                      (kind === category
                        ? "border-app-accent bg-app-selected text-app-accent"
                        : "border-app-border text-app-secondary hover:bg-app-muted")}
                  >
                    {kind === "all" ? "Todos" : searchGroups[kind].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
              <div role="status" className={options.length ? "sr-only" : "px-2 text-sm text-app-secondary"}>
                {!canSearch
                  ? "Escribe al menos dos caracteres para buscar en tu despacho."
                  : loading
                    ? <span className="flex items-center gap-2"><LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" /> Buscando…</span>
                    : response && "results" in response
                      ? options.length
                        ? options.length + (options.length === 1 ? " resultado disponible." : " resultados disponibles.")
                        : "No se encontraron coincidencias."
                      : null}
              </div>

              {response && "error" in response && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-surface p-3 text-sm text-danger-foreground">
                  <p role="alert">{response.error}</p>
                  <button
                    type="button"
                    className="rounded px-2 py-1 font-medium underline"
                    onClick={() => {
                      resetResults();
                      setAttempt((previous) => previous + 1);
                      input.current?.focus();
                    }}
                  >
                    Reintentar
                  </button>
                </div>
              )}

              {options.length > 0 && (
                <div id="global-search-results" role="listbox" aria-label="Resultados de búsqueda" className="space-y-3">
                  {groupOrder.map((kind) => {
                    const Icon = icons[kind];
                    return groups[kind].length > 0 && (
                      <div key={kind} role="group" aria-labelledby={"search-group-" + kind}>
                        <p id={"search-group-" + kind} className="px-2 py-1 text-xs font-semibold text-app-subtle">
                          {searchGroups[kind].label}
                        </p>
                        {groups[kind].map((item) => {
                          const id = optionId(item);
                          const selected = id === (active && optionId(active));
                          return (
                            <Link
                              key={id}
                              id={id}
                              role="option"
                              aria-selected={selected}
                              tabIndex={-1}
                              href={searchResultHref(item)}
                              prefetch={false}
                              onClick={() => changeOpen(false)}
                              className={"flex items-start gap-3 rounded-md border px-2 py-2.5 " +
                                (selected ? "border-app-input bg-app-selected" : "border-transparent hover:bg-app-muted")}
                            >
                              <Icon size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-app-accent" />
                              <div className="min-w-0 flex-1">
                                <p className="wrap-anywhere text-sm font-semibold">
                                  {item.kind === "case" && <span className="mr-2 font-mono text-xs text-app-accent">{item.reference}</span>}
                                  {item.title}
                                </p>
                                <p className="mt-0.5 wrap-anywhere text-xs leading-5 text-app-secondary">{resultDetails(item).filter(Boolean).join(" · ")}</p>
                                {item.kind === "document" && item.match && (
                                  <div className="mt-1 border-l border-app-input pl-2 text-xs leading-5 text-app-secondary">
                                    <p className="font-medium text-app-accent">
                                      Coincidencia en el contenido{item.match.page !== null && " · Página " + item.match.page}
                                    </p>
                                    {item.match.excerpt && <p className="line-clamp-2 wrap-anywhere">{item.match.excerpt}</p>}
                                  </div>
                                )}
                              </div>
                              <ArrowUpRight size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-app-subtle" />
                            </Link>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <footer className="hidden gap-4 border-t border-app-border px-5 py-2.5 text-xs text-app-subtle sm:flex">
              <span><kbd>↑ ↓</kbd> Seleccionar</span>
              <span><kbd>Enter</kbd> Abrir</span>
              <span><kbd>Esc</kbd> Cerrar</span>
            </footer>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
