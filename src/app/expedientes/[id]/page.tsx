// Reúne el detalle del expediente con su cliente, sus documentos, sus tareas y su cronología. Las
// acciones de la cabecera dependen del estado de la ficha.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseTimeline } from "./case-timeline";

import type { CaseEvent } from "@/lib/cases/events";

import {
  ArrowLeft,
  Pencil,
  Scale,
  UserRound,
  CalendarDays,
  BriefcaseBusiness,
  FileText,
  Clock3,
  Sparkles,
} from "lucide-react";

import { z } from "zod";

import { requireWorkspace, type WorkspaceContext } from "@/lib/auth/workspace";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";

import { CaseStatusBadge } from "@/components/workspace/case-status-badge";
import { RelatedDocuments } from "@/components/workspace/related-documents";
import type { TaskListRow } from "@/lib/tasks/model";

import {
  Heading,
  LoadState,
  PanelLoadState,
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  jurisdictionLabels,
  formatCaseDate,
  type CaseDetail,
} from "@/lib/cases/model";

import { CaseLifecycle } from "./case-lifecycle";
import { CaseTasks } from "./case-tasks";

interface Props {
  params: Promise<{ id: string }>;
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div>
      <dt className="mb-1 text-xs font-medium text-app-subtle">
        {label}
      </dt>

      <dd className="break-words text-sm font-medium text-app-foreground">
        {value || "No especificado"}
      </dd>
    </div>
  );
}

async function Content({ params }: Props) {
  const { supabase, workspace } =
    await requireWorkspace();

  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const { data, error } = await supabase
    .from("cases")
    .select(`
      id,
      version,
      reference,
      client_id,
      title,
      jurisdiction,
      subject,
      description,
      phase,
      opposing_party,
      court,
      court_case_number,
      nig,
      opened_on,
      closed_on,
      status,
      assigned_to,
      archived_at,
      transition_reason,
      created_at,
      updated_at,
      client:clients(id, name, email, phone, archived_at)
    `)
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<CaseDetail & {
      client: { id: string; name: string; email: string | null; phone: string | null; archived_at: string | null } | null;
    }, { merge: false }>();

  if (error) {
    throw new Error(
      "No se pudo cargar el expediente."
    );
  }

  if (!data) {
    notFound();
  }

  const item = data;
  const { client } = item;
  if (!client) {
    throw new Error(
      "No se pudo cargar el cliente asociado."
    );
  }

  // Las acciones que necesitan modificar el expediente quedan sujetas a su estado de cierre y archivo.
  const editable =
    !item.archived_at && item.status !== "closed";

  // La lista recibe un instante común para evaluar vencimientos de forma consistente durante ese
  // renderizado.
  const taskRenderedAt = new Date().toISOString();
  // La lista de actuaciones visibles y el total de abiertas son dos consultas independientes.
  const [caseTasksResult, openTasksResult] = await Promise.all([
    supabase
      .from("tasks")
      .select("*", { count: "exact" })
      .eq("org_id", workspace.orgId)
      .eq("case_id", item.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("due_time", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(10),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("org_id", workspace.orgId)
      .eq("case_id", item.id)
      .in("status", ["pending", "in_progress"]),
  ]);

  return (
    <WorkspaceShell workspace={workspace}>
      <Link
        href="/expedientes"
        className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"
      >
        <ArrowLeft size={16} />
        Volver a expedientes
      </Link>

      <Heading
        title={item.title}
        description={item.reference}
      >
        {!item.archived_at && (
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/asistente?case=${item.id}`}
              className={secondaryClass}
            >
              <Sparkles size={17} className="text-app-accent" />
              Consultar con IA
            </Link>

            {editable && (
              <Link
                href={`/expedientes/${id}/editar`}
                className={primaryClass}
              >
                <Pencil size={16} />
                Editar expediente
              </Link>
            )}
          </div>
        )}
      </Heading>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <CaseStatusBadge
          status={item.status}
          archived={Boolean(item.archived_at)}
        />

        <span className="inline-flex items-center gap-1.5 rounded-full bg-app-surface px-3 py-1 text-xs font-medium text-app-subtle">
          <Scale size={14} />

          {jurisdictionLabels[item.jurisdiction]}
        </span>

        <span className="inline-flex items-center gap-1.5 text-xs text-app-subtle">
          <CalendarDays size={14} />

          Abierto el {formatCaseDate(item.opened_on)}
        </span>

        <Link href="#gestion-expediente" className="rounded px-1 py-1 text-xs font-medium text-app-accent hover:underline xl:hidden">
          Gestión del expediente
        </Link>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:grid-rows-[auto_1fr]">
          <section className={panelClass + " min-w-0 p-5 xl:col-start-2 xl:row-start-1"}>
            <div className="mb-5 flex items-center gap-2">
              <UserRound
                size={19}
                className="text-app-accent"
              />

              <h2 className="font-semibold">
                Cliente asociado
              </h2>
            </div>

            <div className="mb-5 flex items-center gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-full bg-success-surface font-semibold text-app-accent">
                {client.name.slice(0, 2).toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="break-words font-medium">
                  {client.name}
                </p>

                <p className="text-xs text-app-subtle">
                  {client.archived_at
                    ? "Cliente archivado"
                    : "Cliente del despacho"}
                </p>
              </div>
            </div>

            <dl className="space-y-4">
              <DetailField
                label="Correo electrónico"
                value={client.email}
              />

              <DetailField
                label="Teléfono"
                value={client.phone}
              />
            </dl>

            <Link
              href={`/clientes/${client.id}`}
              className="mt-5 block text-sm font-medium text-app-accent hover:underline"
            >
              Ver ficha del cliente
            </Link>
          </section>

        <div className="min-w-0 space-y-6 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <section className={panelClass + " p-6"}>
            <div className="mb-5 flex items-center gap-2">
              <BriefcaseBusiness
                size={20}
                className="text-app-accent"
              />

              <h2 className="text-lg font-semibold">
                Datos del asunto
              </h2>
            </div>

            <dl className="grid gap-6 sm:grid-cols-2">
              <DetailField
                label="Referencia"
                value={item.reference}
              />

              <DetailField
                label="Jurisdicción"
                value={
                  jurisdictionLabels[item.jurisdiction]
                }
              />

              <DetailField
                label="Materia"
                value={item.subject}
              />

              <DetailField
                label="Fase procesal"
                value={item.phase}
              />

              <DetailField
                label="Fecha de apertura"
                value={formatCaseDate(item.opened_on)}
              />

              <DetailField
                label="Fecha de cierre"
                value={
                  item.closed_on
                    ? formatCaseDate(item.closed_on)
                    : "Sin cerrar"
                }
              />
            </dl>
          </section>

          <section className={panelClass + " p-6"}>
            <div className="mb-5 flex items-center gap-2">
              <FileText
                size={20}
                className="text-app-accent"
              />

              <h2 className="text-lg font-semibold">
                Descripción y antecedentes
              </h2>
            </div>

            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-app-secondary">
              {item.description ||
                "No se ha añadido una descripción."}
            </p>
          </section>

          {caseTasksResult.error || openTasksResult.error ? (
            <section
              role="alert"
              className="rounded-xl bg-danger-surface p-5 text-sm text-danger-foreground"
            >
              No se pudieron cargar las tareas del expediente.
            </section>
          ) : (
            <CaseTasks
              caseId={item.id}
              tasks={(caseTasksResult.data ?? []) as TaskListRow[]}
              editable={editable}
              total={caseTasksResult.count ?? 0}
              openCount={openTasksResult.count ?? 0}
              renderedAt={taskRenderedAt}
            />
          )}

          <Suspense fallback={<PanelLoadState />}>
            <RelatedDocuments
              clientId={item.client_id}
              caseId={item.id}
              canUpload={editable}
            />
          </Suspense>

          <Suspense fallback={<PanelLoadState />}>
            <CaseHistory caseId={item.id} editable={editable} supabase={supabase} workspace={workspace} />
          </Suspense>

          <section className={panelClass + " p-6"}>
            <div className="mb-5 flex items-center gap-2">
              <Scale
                size={20}
                className="text-app-accent"
              />

              <h2 className="text-lg font-semibold">
                Información judicial
              </h2>
            </div>

            <dl className="grid gap-6 sm:grid-cols-2">
              <DetailField
                label="Parte contraria"
                value={item.opposing_party}
              />

              <DetailField
                label="Juzgado u organismo"
                value={item.court}
              />

              <DetailField
                label="Número de procedimiento"
                value={item.court_case_number}
              />

              <DetailField
                label="NIG"
                value={item.nig}
              />
            </dl>
          </section>

          {item.transition_reason && (
            <section className={panelClass + " p-6"}>
              <div className="mb-4 flex items-center gap-2">
                <Clock3
                  size={20}
                  className="text-app-accent"
                />

                <h2 className="font-semibold">
                  Último motivo de transición
                </h2>
              </div>

              <p className="whitespace-pre-wrap break-words text-sm text-app-secondary">
                {item.transition_reason}
              </p>
            </section>
          )}

        </div>

        <aside id="gestion-expediente" className="scroll-mt-5 space-y-6 xl:col-start-2 xl:row-start-2">
          <CaseLifecycle
            id={item.id}
            version={item.version}
            status={item.status}
            archived={Boolean(item.archived_at)}
          />

          <section className={panelClass + " p-5"}>
            <h2 className="mb-4 font-semibold">
              Registro del expediente
            </h2>

            <dl className="space-y-4">
              <DetailField
                label="Creado el"
                value={formatCaseDate(item.created_at)}
              />

              <DetailField
                label="Última modificación"
                value={formatCaseDate(item.updated_at)}
              />

              <DetailField
                label="Versión del registro"
                value={String(item.version)}
              />
            </dl>
          </section>
        </aside>
      </div>
    </WorkspaceShell>
  );
}

// Carga los eventos recientes por fecha y usa el identificador como desempate para mantener el orden.
async function CaseHistory({ caseId, editable, supabase, workspace }: WorkspaceContext & {
  caseId: string;
  editable: boolean;
}) {
  const { data: events, error, count } = await supabase
    .from("case_events")
    .select("id, actor_id, event_type, title, description, source, occurred_at", { count: "exact" })
    .eq("org_id", workspace.orgId)
    .eq("case_id", caseId)
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <section className={panelClass + " p-6"}>
        <h2 className="mb-3 text-lg font-semibold">Cronología de actuaciones</h2>
        <p role="alert" className="text-sm text-danger-foreground">
          No se pudo cargar el historial de actuaciones.
        </p>
      </section>
    );
  }

  return (
    <CaseTimeline
      caseId={caseId}
      events={(events ?? []) as CaseEvent[]}
      editable={editable}
      currentUserId={workspace.userId}
      total={count ?? 0}
    />
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LoadState />}>
      <Content params={params} />
    </Suspense>
  );
}
