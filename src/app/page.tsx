import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Files, FolderClosed, Plus, UsersRound } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { ClientStatusBadge, EmptyState, Heading, LoadState, panelClass, primaryClass } from "@/components/workspace/ui";
import { type ClientStatus, shortDate } from "@/lib/clients/model";

// El panel inicial reúne las cifras y los clientes recientes del despacho de la sesión.
async function HomeContent() {
  const { supabase, workspace } = await requireWorkspace();
  const org = workspace.orgId;
  // Las consultas son independientes. Al lanzarlas juntas, el panel espera una sola ronda de datos.
  const [customers, cases, files, recent] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("org_id",org).eq("status","active").is("archived_at",null),
    supabase.from("cases").select("id", { count: "exact", head: true }).eq("org_id",org).neq("status","closed").is("archived_at",null),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("org_id",org).eq("storage_status","stored").is("archived_at",null),
    supabase.from("clients").select("id,name,status,updated_at").eq("org_id",org).is("archived_at",null).order("updated_at",{ascending:false}).limit(5),
  ]);
  // Si falla una consulta, su tarjeta muestra un aviso. Un cero sigue indicando que no hay registros.
  const cards = [
    { label: "Clientes activos", count: customers.error ? null : customers.count, icon: UsersRound },
    { label: "Expedientes abiertos", count: cases.error ? null : cases.count, icon: FolderClosed },
    { label: "Documentos guardados", count: files.error ? null : files.count, icon: Files },
  ];
  return <WorkspaceShell workspace={workspace}>
    <Heading title={"Hola, " + workspace.name} description="Resumen del trabajo de tu despacho.">
      <Link className={primaryClass} href="/clientes/nuevo"><Plus size={17}/> Nuevo cliente</Link>
    </Heading>
    <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ label, count, icon: Icon }) => <article key={label} className={panelClass + " p-5"}>
        <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-[#63756b]">{label}</p><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f0e8] text-[#20563e]"><Icon size={19}/></span></div>
        <p className="mt-4 text-3xl font-semibold tabular-nums">{count ?? "—"}</p>
        {count === null && <p className="mt-2 text-xs text-red-700">No se pudo consultar.</p>}
      </article>)}
    </section>
    <section className={panelClass + " mt-6"}>
      <div className="flex items-center justify-between gap-3 border-b border-[#e0e6df] px-5 py-4"><h2 className="font-semibold">Clientes recientes</h2><Link href="/clientes" className="inline-flex items-center gap-1 text-sm font-medium text-[#20563e] hover:underline">Todos los clientes <ArrowUpRight size={16}/></Link></div>
      {recent.error ? <p role="alert" className="p-5 text-sm text-red-700">No se pudieron cargar los clientes.</p> : !recent.data?.length ?
        <EmptyState title="Aún no tienes clientes" text="Crea tu primer cliente para comenzar a organizar el despacho." href="/clientes/nuevo" action="Nuevo cliente"/> :
        <ul className="divide-y divide-[#e0e6df]">{recent.data.map(c=><li key={c.id}><Link href={"/clientes/"+c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-[#f7f8f5]"><div><p className="font-medium">{c.name}</p><p className="mt-1 text-xs text-[#63756b]">Actualizado {shortDate(c.updated_at)}</p></div><ClientStatusBadge status={c.status as ClientStatus}/></Link></li>)}</ul>}
    </section>
  </WorkspaceShell>;
}
// Next.js muestra la espera mientras el servidor carga los datos de este usuario.
export default function Home(){ return <Suspense fallback={<LoadState/>}><HomeContent/></Suspense>; }
