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
              className="text-[#20563e]"
            />

            <h2 className="text-lg font-semibold">
              Cronología de actuaciones
            </h2>
          </div>

          <p className="mt-1 text-sm text-[#63756b]">
            Historial de actividad del expediente.
          </p>
        </div>

        <span className="rounded-full bg-[#f0f3ef] px-3 py-1 text-xs font-medium text-[#63756b]">
          {total} actuaciones
        </span>
      </div>

      {editable && (
        <div className="mb-6">
          <EventForm caseId={caseId} />
        </div>
      )}

      {!editable && (
        <p className="mb-6 rounded-lg bg-neutral-50 p-3 text-sm text-[#63756b]">
          El historial está disponible en modo de solo lectura.
        </p>
      )}

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#d4dfd4] py-10 text-center">
          <CalendarDays
            size={28}
            className="mx-auto mb-3 text-[#63756b]"
          />

          <p className="font-medium">
            No hay actuaciones registradas
          </p>

          <p className="mt-1 text-sm text-[#63756b]">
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
                ? "bg-emerald-50 text-emerald-700"
                : event.source === "ai_confirmed"
                  ? "bg-violet-50 text-violet-700"
                  : "bg-slate-100 text-slate-600";

            return (
              <li
                key={event.id}
                className="relative flex gap-4 pb-6 last:pb-0"
              >
                {index < events.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-[19px] top-10 w-px bg-[#dce5dc]"
                  />
                )}

                <div
                  className={
                    "relative z-10 grid size-10 shrink-0 place-items-center rounded-full " +
                    iconColor
                  }
                >
                  <Icon size={18} />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-sm font-semibold text-[#23372e]">
                      {event.title}
                    </h3>

                    <span className="rounded-full bg-[#f0f3ef] px-2 py-0.5 text-[10px] font-medium text-[#63756b]">
                      {eventSourceLabels[event.source]}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#63756b]">
                    {eventLabels[event.event_type] ??
                      "Actuación"}

                    {" · "}

                    {formatEventDate(event.occurred_at)}
                  </p>

                  {event.description && (
                    <div className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-[#f7f8f5] p-3 text-sm leading-6 text-[#43564c]">
                      {event.description}
                    </div>
                  )}

                  <p className="mt-2 text-xs text-[#63756b]">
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
        <p className="mt-6 border-t border-[#e0e6df] pt-4 text-center text-xs text-[#63756b]">
          Mostrando las {events.length} actuaciones más
          recientes de un total de {total}.
        </p>
      )}
    </section>
  );
}