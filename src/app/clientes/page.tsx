// Busca clientes dentro del despacho con los filtros de la URL. La paginación mantiene la búsqueda, los
// filtros y el orden elegidos.

import { Suspense } from "react";
import Link from "next/link";
import { Plus, Search, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { requireWorkspace, type WorkspaceContext } from "@/lib/auth/workspace";
import { type ClientListRow, clientTypeLabels } from "@/lib/clients/model";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { FilterForm } from "@/components/workspace/filter-form";
import { ClientStatusBadge, EmptyState, Heading, inputClass, LoadState, PanelLoadState, TableViewport, panelClass, primaryClass, secondaryClass } from "@/components/workspace/ui";

type Query = Record<string,string|string[]|undefined>;
// Cada filtro espera un solo valor de la URL. Los parámetros repetidos se tratan como vacíos.
const one = (value:string|string[]|undefined) => typeof value==="string"?value:"";

type Props = { searchParams: Promise<Query> };

async function ClientResults({ searchParams, workspace, supabase }: Props & WorkspaceContext) {
  const query=await searchParams;
  // Los parámetros se normalizan antes de consultar, tanto si vienen del formulario como de un enlace
  // escrito directamente.
  const q=one(query.q).trim().slice(0,150);
  const type=["individual","company"].includes(one(query.type))?one(query.type):"";
  const status=["active","inactive","prospect"].includes(one(query.status))?one(query.status):"";
  const archived=one(query.archived)==="yes";
  const sort=one(query.sort)==="updated"?"updated":"name";
  const page=Math.min(100000,Math.max(1,Math.floor(Number(one(query.page))||1)));
  // La base devuelve los clientes de la página y el total con los mismos filtros y permisos.
  const {data,error}=await supabase.rpc("search_clients",{p_org_id:workspace.orgId,p_query:q,p_type:type||null,p_status:status||null,p_archived:archived,p_page:page,p_sort:sort});
  const result=data as {rows:ClientListRow[];total:number}|null;
  const clients=result?.rows??[];
  const total=result?.total??0;
  const pages=Math.max(1,Math.ceil(total/25));
  // Los enlaces de paginación conservan la búsqueda, los filtros y el orden elegidos.
  const pageLink=(next:number)=>"/clientes?"+new URLSearchParams({q,type,status,archived:archived?"yes":"no",sort,page:String(next)}).toString();

  return (
    <div className={panelClass}>
      <FilterForm key={JSON.stringify([q, type, status, archived, sort])} action="/clientes" className="flex flex-wrap items-end gap-3 border-b border-app-border p-4">
        <div className="min-w-[220px] flex-1"><label htmlFor="q" className="mb-1.5 block text-xs font-medium text-app-secondary">Buscar clientes</label><div className="relative"><Search className="absolute left-3 top-3.5 text-app-subtle" size={17}/><input id="q" name="q" placeholder="Nombre, correo, teléfono o ID" defaultValue={q} className={inputClass+" pl-9"} maxLength={150}/></div></div>
        <div><label htmlFor="filter-type" className="mb-1.5 block text-xs font-medium text-app-secondary">Tipo</label><select id="filter-type" name="type" defaultValue={type} className={inputClass}><option value="">Todos</option><option value="individual">Persona física</option><option value="company">Persona jurídica</option></select></div>
        <div><label htmlFor="filter-status" className="mb-1.5 block text-xs font-medium text-app-secondary">Estado</label><select id="filter-status" name="status" defaultValue={status} className={inputClass}><option value="">Todos</option><option value="active">Activo</option><option value="prospect">Potencial</option><option value="inactive">Inactivo</option></select></div>
        <div><label htmlFor="filter-archive" className="mb-1.5 block text-xs font-medium text-app-secondary">Vista</label><select id="filter-archive" name="archived" defaultValue={archived?"yes":"no"} className={inputClass}><option value="no">Sin archivar</option><option value="yes">Archivados</option></select></div>
        <div><label htmlFor="sort" className="mb-1.5 block text-xs font-medium text-app-secondary">Orden</label><select id="sort" name="sort" defaultValue={sort} className={inputClass}><option value="name">Nombre</option><option value="updated">Más recientes</option></select></div>
        <button type="submit" className={primaryClass+" h-11"}>Buscar</button>
        {(q||type||status||archived||sort!=="name")&&<Link href="/clientes" className={secondaryClass+" h-11"}>Limpiar</Link>}
      </FilterForm>
      {error ? <p role="alert" className="p-6 text-sm text-danger-foreground">No se pudieron cargar los clientes. Comprueba que has aplicado la migración de búsqueda e inténtalo de nuevo.</p> :
      !clients.length ? <EmptyState title={total?"No hay resultados en esta página":q||type||status||archived?"No hay coincidencias":"Aún no tienes clientes"} text={q||type||status||archived?"Prueba con otros filtros.":undefined} href={q||type||status||archived||total?"/clientes":"/clientes/nuevo"} action={q||type||status||archived||total?"Volver a la lista":"Crear cliente"}/> :
      <TableViewport label="Listado de clientes"><table className="w-full min-w-[690px] text-left text-sm"><thead className="border-b border-app-border bg-app-background text-xs font-medium text-app-subtle"><tr><th className="px-5 py-3">Nombre</th><th className="px-5 py-3">Tipo</th><th className="px-5 py-3">Contacto</th><th className="px-5 py-3">Estado</th><th className="px-5 py-3 text-center">Expedientes</th><th className="px-5 py-3"><span className="sr-only">Acciones</span></th></tr></thead><tbody className="divide-y divide-app-border">{clients.map(client=><tr key={client.id} className="hover:bg-app-background"><td className="px-5 py-4"><Link className="font-medium text-app-accent hover:underline" href={"/clientes/"+client.id}>{client.name}</Link></td><td className="px-5 py-4 text-app-subtle">{clientTypeLabels[client.type]}</td><td className="max-w-[200px] px-5 py-4"><p className="truncate">{client.email||"—"}</p>{client.phone&&<p className="mt-1 text-xs text-app-subtle">{client.phone}</p>}</td><td className="px-5 py-4"><ClientStatusBadge status={client.status} archived={!!client.archived_at}/></td><td className="px-5 py-4 text-center tabular-nums">{client.case_count}</td><td className="px-5 py-4 text-right"><Link aria-label={"Abrir ficha de "+client.name} href={"/clientes/"+client.id} className="inline-flex rounded-lg p-2 text-app-accent hover:bg-app-selected"><ArrowRight size={17}/></Link></td></tr>)}</tbody></table></TableViewport>}
      {!error&&<div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border p-4 text-sm text-app-subtle"><span>{total} cliente{total===1?"":"s"} · Página {Math.min(page,pages)} de {pages}</span><div className="flex gap-2">{page>1&&<Link className={secondaryClass} href={pageLink(page-1)} aria-label="Página anterior"><ChevronLeft size={17}/></Link>}{page<pages&&<Link className={secondaryClass} href={pageLink(page+1)} aria-label="Página siguiente"><ChevronRight size={17}/></Link>}</div></div>}
    </div>
  );
}

// Abre la navegación del despacho y deja que el listado cargue dentro de su propio estado de espera.
async function ClientsContent({ searchParams }: Props) {
  const context = await requireWorkspace();
  return (
    <WorkspaceShell workspace={context.workspace}>
      <Heading title="Clientes" description="Consulta y gestiona los clientes de tu despacho.">
        <Link className={primaryClass} href="/clientes/nuevo"><Plus size={17}/> Nuevo cliente</Link>
      </Heading>
      <Suspense fallback={<PanelLoadState />}>
        <ClientResults {...context} searchParams={searchParams} />
      </Suspense>
    </WorkspaceShell>
  );
}
// El contenido se carga en el servidor con la sesión del despacho y los filtros de la URL.
export default function ClientsPage({searchParams}:{searchParams:Promise<Query>}) {return <Suspense fallback={<LoadState/>}><ClientsContent searchParams={searchParams}/></Suspense>;}
