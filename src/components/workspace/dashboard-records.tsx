import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { WorkspaceContext } from "@/lib/auth/workspace";
import type { CaseStatus } from "@/lib/cases/model";
import { caseEventDisplayTitle, eventLabels, formatEventDate, type CaseEvent } from "@/lib/cases/events";
import { shortDate, type ClientStatus } from "@/lib/clients/model";
import { CaseStatusBadge } from "./case-status-badge";
import { ClientStatusBadge, panelClass } from "./ui";

type RecentCase = {
  id: string;
  reference: string;
  title: string;
  status: CaseStatus;
  updated_at: string;
  client: { name: string } | null;
};

// El panel de actividad recibe el expediente junto con cada actuación para enlazarlo sin otra consulta.
type RecentEvent = Pick<CaseEvent, "id" | "event_type" | "title" | "description" | "occurred_at"> & {
  case: { id: string; reference: string; title: string } | null;
};

const panelHeader = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-app-border px-4 py-3.5";
const textLink = "inline-flex items-center gap-1 rounded-sm text-sm font-medium text-app-accent hover:underline";

// El resumen prioriza los expedientes que se han actualizado recientemente y omite los archivados.
export async function RecentCases({ supabase, workspace }: WorkspaceContext) {
  const { data, error } = await supabase.from("cases")
    .select("id, reference, title, status, updated_at, client:clients(name)")
    .eq("org_id", workspace.orgId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(5)
    .overrideTypes<RecentCase[], { merge: false }>();

  return (
    <section aria-labelledby="recent-cases-heading" className={panelClass}>
      <header className={panelHeader}>
        <h2 id="recent-cases-heading" className="font-semibold">Expedientes recientes</h2>
        <Link href="/expedientes" className={textLink}>Ver expedientes <ArrowUpRight size={14} aria-hidden="true" /></Link>
      </header>
      {error ? (
        <p role="alert" className="px-4 py-4 text-sm text-danger-foreground">No se pudieron cargar los expedientes.</p>
      ) : !data?.length ? (
        <p className="px-4 py-5 text-sm text-app-subtle">Todavía no hay expedientes sin archivar.</p>
      ) : (
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Últimos expedientes actualizados</caption>
          <thead className="border-b border-app-border bg-app-muted text-xs">
            <tr>
              <th scope="col" className="w-[60%] px-4 py-2 sm:w-[39%]">Expediente</th>
              <th scope="col" className="hidden px-2 py-2 sm:table-cell sm:w-[22%]">Cliente</th>
              <th scope="col" className="w-[40%] px-3 py-2 sm:w-[17%]">Estado</th>
              <th scope="col" className="hidden px-3 py-2 sm:table-cell sm:w-[22%]">Última actualización</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border">
            {data.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 break-words">
                  <Link href={`/expedientes/${item.id}`} className="block rounded-sm font-medium hover:text-app-accent hover:underline">
                    <span className="block text-xs font-normal text-app-subtle">{item.reference}</span>
                    {item.title}
                  </Link>
                  <span className="mt-1 block text-xs text-app-subtle sm:hidden">{item.client?.name ?? "Cliente no disponible"}</span>
                </td>
                <td className="hidden px-2 py-3 break-words text-app-secondary sm:table-cell">{item.client?.name ?? "Cliente no disponible"}</td>
                <td className="px-3 py-3">
                  <CaseStatusBadge status={item.status} />
                  <time dateTime={item.updated_at} className="mt-1 block text-xs text-app-subtle sm:hidden">{shortDate(item.updated_at)}</time>
                </td>
                <td className="hidden px-3 py-3 text-xs text-app-subtle sm:table-cell">
                  <time dateTime={item.updated_at}>{formatEventDate(item.updated_at)}</time>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export async function RecentActivity({ supabase, workspace }: WorkspaceContext) {
  // La cronología ya contiene los eventos visibles al despacho. No se consulta la auditoría interna.
  const { data, error } = await supabase.from("case_events")
    .select("id, event_type, title, description, occurred_at, case:cases(id, reference, title)")
    .eq("org_id", workspace.orgId)
    .in("event_type", Object.keys(eventLabels))
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(8)
    .overrideTypes<RecentEvent[], { merge: false }>();

  return (
    <section aria-labelledby="activity-heading" className={panelClass}>
      <header className={panelHeader}>
        <h2 id="activity-heading" className="font-semibold">Actividad reciente</h2>
      </header>
      {error ? (
        <p role="alert" className="px-4 py-4 text-sm text-danger-foreground">No se pudo cargar la actividad del despacho.</p>
      ) : !data?.length ? (
        <p className="px-4 py-5 text-sm text-app-subtle">Aún no hay actuaciones en la cronología.</p>
      ) : (
        <ol className="divide-y divide-app-border">
          {data.map((event) => {
            const label = eventLabels[event.event_type] ?? "Actuación";
            // Para tareas, el evento guarda el nombre de la actuación en la descripción.
            const taskTitle = event.event_type.startsWith("tasks.") || event.event_type === "ai.task_confirmed"
              ? event.description
              : null;
            const title = taskTitle || caseEventDisplayTitle(event);

            return (
              <li key={event.id} className="px-4 py-3 text-sm break-words">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs text-app-subtle">
                  {title !== label && <span>{label}</span>}
                  <time dateTime={event.occurred_at}>{formatEventDate(event.occurred_at)}</time>
                </div>
                <p className="mt-0.5 font-medium">{title}</p>
                {event.case && (
                  <Link href={`/expedientes/${event.case.id}`} className="mt-1 block rounded-sm text-xs leading-5 text-app-accent hover:underline">
                    {event.case.reference} <span aria-hidden="true">·</span> {event.case.title}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// Esta lista muestra clientes recientes del mismo despacho, aunque todavía no tengan expedientes.
export async function RecentClients({ supabase, workspace }: WorkspaceContext) {
  const { data, error } = await supabase.from("clients")
    .select("id, name, status, updated_at")
    .eq("org_id", workspace.orgId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .order("id")
    .limit(5)
    .overrideTypes<{ id: string; name: string; status: ClientStatus; updated_at: string }[], { merge: false }>();

  return (
    <details className={panelClass}>
      <summary className="cursor-pointer rounded-sm px-4 py-3.5 text-sm font-medium hover:bg-app-muted">Clientes recientes</summary>
      <div className="border-t border-app-border">
        {error ? (
          <p role="alert" className="px-4 py-3 text-sm text-danger-foreground">No se pudieron cargar los clientes.</p>
        ) : !data?.length ? (
          <p className="px-4 py-3 text-sm text-app-subtle">No hay clientes recientes.</p>
        ) : (
          <ul className="divide-y divide-app-border">
            {data.map((client) => (
              <li key={client.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <Link href={`/clientes/${client.id}`} className="rounded-sm text-sm break-words text-app-accent hover:underline">{client.name}</Link>
                  <time dateTime={client.updated_at} className="mt-0.5 block text-xs text-app-subtle">{shortDate(client.updated_at)}</time>
                </div>
                <ClientStatusBadge status={client.status} />
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-app-border px-4 py-2.5">
          <Link href="/clientes" className={textLink}>Ver clientes <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
    </details>
  );
}
