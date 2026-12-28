// Compone el panel de inicio con indicadores, clientes recientes, el acceso a LexDesk AI y el resumen
// de tareas del despacho.

import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Files, FolderClosed, Plus, UsersRound } from "lucide-react";
import { requireWorkspace, type WorkspaceContext } from "@/lib/auth/workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import {
  AssistantShortcut,
} from "@/components/workspace/assistant-shortcut";
import { DashboardTasks } from "@/components/workspace/dashboard-tasks";
import { ClientStatusBadge, EmptyState, Heading, LoadState, PanelLoadState, panelClass, primaryClass } from "@/components/workspace/ui";
import { type ClientStatus, shortDate } from "@/lib/clients/model";

async function HomeMetrics({ supabase, workspace: { orgId: org } }: WorkspaceContext) {
  const [customers, cases, files] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("org_id",org).eq("status","active").is("archived_at",null),
    supabase.from("cases").select("id", { count: "exact", head: true }).eq("org_id",org).neq("status","closed").is("archived_at",null),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("org_id",org).eq("storage_status","stored").is("archived_at",null),
  ]);
  // Si falla una consulta, su tarjeta muestra un aviso. Un cero sigue indicando que no hay registros.
  const cards = [
    { label: "Clientes activos", count: customers.error ? null : customers.count, icon: UsersRound },
    { label: "Expedientes abiertos", count: cases.error ? null : cases.count, icon: FolderClosed },
    { label: "Documentos guardados", count: files.error ? null : files.count, icon: Files },
  ];
  return (
    <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ label, count, icon: Icon }) => <article key={label} className={panelClass + " p-5"}>
        <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-app-subtle">{label}</p><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-app-selected text-app-accent"><Icon size={19}/></span></div>
        <p className="mt-4 text-3xl font-semibold tabular-nums">{count ?? "—"}</p>
        {count === null && <p className="mt-2 text-xs text-danger-foreground">No se pudo consultar.</p>}
      </article>)}
    </section>
  );
}

async function RecentClients({ supabase, workspace }: WorkspaceContext) {
  const recent = await supabase.from("clients").select("id,name,status,updated_at").eq("org_id", workspace.orgId).is("archived_at",null).order("updated_at",{ascending:false}).limit(5);

  return (
    <section className={panelClass}>
      <div className="flex items-center justify-between gap-3 border-b border-app-border px-5 py-4"><h2 className="font-semibold">Clientes recientes</h2><Link href="/clientes" className="inline-flex items-center gap-1 text-sm font-medium text-app-accent hover:underline">Todos los clientes <ArrowUpRight size={16}/></Link></div>
      {recent.error ? <p role="alert" className="p-5 text-sm text-danger-foreground">No se pudieron cargar los clientes.</p> : !recent.data?.length ?
        <EmptyState title="Aún no tienes clientes" text="Crea tu primer cliente para comenzar a organizar el despacho." href="/clientes/nuevo" action="Nuevo cliente"/> :
        <ul className="divide-y divide-app-border">{recent.data.map(c=><li key={c.id}><Link href={"/clientes/"+c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-app-background"><div><p className="font-medium">{c.name}</p><p className="mt-1 text-xs text-app-subtle">Actualizado {shortDate(c.updated_at)}</p></div><ClientStatusBadge status={c.status as ClientStatus}/></Link></li>)}</ul>}
    </section>
  );
}

// Los indicadores y los clientes recientes pueden mostrarse en cuanto llega cada consulta.
async function HomeContent() {
  const context = await requireWorkspace();
  return (
    <WorkspaceShell workspace={context.workspace}>
      <Heading title={"Hola, " + context.workspace.name} description="Resumen del trabajo de tu despacho.">
        <Link className={primaryClass} href="/clientes/nuevo"><Plus size={17}/> Nuevo cliente</Link>
      </Heading>
      <Suspense fallback={<PanelLoadState />}>
        <HomeMetrics {...context} />
      </Suspense>
      <div className="mt-6">
        <AssistantShortcut />
      </div>
      <div className="mt-6">
        <Suspense fallback={<PanelLoadState />}>
          <RecentClients {...context} />
        </Suspense>
      </div>
      <Suspense fallback={<div className="mt-8"><PanelLoadState /></div>}>
        <DashboardTasks />
      </Suspense>
    </WorkspaceShell>
  );
}
// Next.js muestra la espera mientras el servidor carga los datos de este usuario.
export default function Home(){ return <Suspense fallback={<LoadState/>}><HomeContent/></Suspense>; }
