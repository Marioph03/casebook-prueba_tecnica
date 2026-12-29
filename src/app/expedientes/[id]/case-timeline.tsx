// Ordena las actuaciones del expediente y distingue su procedencia. Ofrece el registro manual cuando el
// expediente admite cambios.

import {
  Activity,
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  Bot,
  CalendarDays,
  FileText,
  Mail,
  MessageSquare,
  NotebookPen,
  Pencil,
  Phone,
  PlusCircle,
  Scale,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import {
  caseEventDisplayTitle,
  eventLabels,
  eventSourceLabels,
  formatEventDate,
  type CaseEvent,
} from "@/lib/cases/events";

import {
  panelClass,
} from "@/components/workspace/ui";

import { EventForm } from "./event-form";

interface Props {
  caseId: string;
  events: CaseEvent[];
  editable: boolean;
  currentUserId: string;
  total: number;
}

// Los tipos conocidos mantienen su icono aunque cambie el título de la actuación. Un tipo nuevo
// puede aparecer con el icono genérico hasta que tenga uno propio.
const eventIcons: Record<string, LucideIcon> = {
  "cases.created": PlusCircle,
  "cases.updated": Pencil,
  "cases.status_changed": ArrowRightLeft,
  "cases.archived": Archive,
  "cases.restored": ArchiveRestore,

  "documents.storage_status_changed": FileText,

  "manual.note": NotebookPen,
  "manual.call": Phone,
  "manual.meeting": UsersRound,
  "manual.email": Mail,
  "manual.hearing": Scale,
  "manual.communication": MessageSquare,
  "manual.other": Activity,
};

export function CaseTimeline({
  caseId,
  events,
  editable,
  currentUserId,
  total,
}: Props) {
  return (
    <section
      id="actuaciones"
      className={panelClass + " scroll-mt-6 p-6"}
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity
              size={20}
              className="text-app-accent"
            />

            <h2 className="text-lg font-semibold">
              Cronología de actuaciones
            </h2>
          </div>

          <p className="mt-1 text-sm text-app-subtle">
            De la actuación más reciente a la más antigua.
          </p>
        </div>

        <span className="rounded-full bg-app-muted px-3 py-1 text-xs font-medium text-app-subtle">
          {total} actuaciones
        </span>
      </div>

      {editable && (
        <div className="mb-6">
          <EventForm caseId={caseId} />
        </div>
      )}

      {!editable && (
        <p className="mb-6 rounded-lg bg-app-muted p-3 text-sm text-app-subtle">
          El historial está disponible en modo de solo lectura.
        </p>
      )}

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-app-input py-10 text-center">
          <CalendarDays
            size={28}
            className="mx-auto mb-3 text-app-subtle"
          />

          <p className="font-medium">
            No hay actuaciones registradas
          </p>

          <p className="mt-1 text-sm text-app-subtle">
            La actividad del expediente aparecerá aquí.
          </p>
        </div>
      ) : (
        <ol className="space-y-0">
          {events.map((event, index) => {
            const Icon =
              event.source === "ai_confirmed"
                ? Bot
                : eventIcons[event.event_type] ?? Activity;

            const iconColor =
              event.source === "human"
                ? "bg-success-surface text-success-foreground"
                : event.source === "ai_confirmed"
                  ? "bg-violet-surface text-violet-foreground"
                  : "bg-app-muted text-app-subtle";

            return (
              <li
                key={event.id}
                className="relative flex gap-4 pb-6 last:pb-0"
              >
                {index < events.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-[19px] top-10 w-px bg-app-selected"
                  />
                )}

                <div
                  className={
                    "relative z-10 grid size-10 shrink-0 place-items-center rounded-full " +
                    iconColor
                  }
                >
                  <Icon size={18} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-sm font-semibold text-app-foreground">
                      {caseEventDisplayTitle(event)}
                    </h3>

                    <span className={"rounded-md px-2 py-0.5 text-xs font-medium " + iconColor}>
                      {eventSourceLabels[event.source]}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-app-subtle">
                    {eventLabels[event.event_type] ??
                      "Actuación"}

                    {" · "}

                    <time dateTime={event.occurred_at}>{formatEventDate(event.occurred_at)}</time>
                  </p>

                  {event.description && (
                    <div className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-app-background p-3 text-sm leading-6 text-app-secondary">
                      {event.description}
                    </div>
                  )}

                  <p className="mt-2 text-xs text-app-subtle">
                    {event.actor_id === currentUserId
                      ? "Registrado por ti"
                      : event.actor_id
                        ? "Registrado por un miembro del despacho"
                        : "Registrado por el sistema"}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {total > events.length && (
        <p className="mt-6 border-t border-app-border pt-4 text-center text-xs text-app-subtle">
          Mostrando las {events.length} actuaciones más
          recientes de un total de {total}.
        </p>
      )}
    </section>
  );
}
