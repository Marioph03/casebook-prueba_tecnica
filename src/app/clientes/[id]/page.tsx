import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Pencil } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/workspace";
import { type Client, clientTypeLabels, caseStatusLabels, shortDate } from "@/lib/clients/model";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { ClientStatusBadge, EmptyState, Heading, LoadState, panelClass, secondaryClass } from "@/components/workspace/ui";
import { ArchiveAction } from "./archive-action";

// La ficha solo puede abrirse con un identificador válido y un cliente del despacho actual.
async function Content({params}:{params:Promise<{id:string}>}){
  const {workspace,supabase}=await requireWorkspace();
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success) notFound();
  const {data,error}=await supabase.from("clients").select("*").eq("id",id).eq("org_id",workspace.orgId).maybeSingle();
  if(error) throw new Error("No se pudo cargar el cliente");
  if(!data) notFound();
  const client=data as Client;
  // Los expedientes y documentos se consultan en paralelo. Solo se muestran documentos cuyo archivo ya está guardado.
  const [cases,docs]=await Promise.all([
    supabase.from("cases").select("id,reference,title,status,archived_at").eq("org_id",workspace.orgId).eq("client_id",id).order("updated_at",{ascending:false}).limit(25),
    supabase.from("documents").select("id,display_name,case_id,archived_at").eq("org_id",workspace.orgId).eq("client_id",id).eq("storage_status","stored").order("created_at",{ascending:false}).limit(25),
  ]);
  // La ficha agrupa los datos de contacto y las fechas para presentar todos los campos con el mismo formato.
  const fields=[["Tipo",clientTypeLabels[client.type]],["Correo",client.email],["Teléfono",client.phone],["Identificador ficticio",client.tax_id],["Ciudad",client.city],["Dirección",client.address],["Creado",shortDate(client.created_at)],["Actualizado",shortDate(client.updated_at)]];
  return <WorkspaceShell workspace={workspace}>
    <Link href="/clientes" className="mb-5 inline-flex items-center gap-2 text-sm text-[#20563e] hover:underline"><ArrowLeft size={16}/> Clientes</Link>
    <Heading title={client.name}><div className="flex flex-wrap items-start gap-2"><ClientStatusBadge status={client.status} archived={!!client.archived_at}/>{!client.archived_at&&<Link href={"/clientes/"+id+"/editar"} className={secondaryClass}><Pencil size={17}/> Editar</Link>}<ArchiveAction id={id} version={client.version} archived={!!client.archived_at}/></div></Heading>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="space-y-5">
        <section className={panelClass+" p-5 sm:p-6"}><h2 className="text-lg font-semibold">Datos del cliente</h2><dl className="mt-5 grid gap-5 sm:grid-cols-2">{fields.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs text-[#63756b]">{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value||"—"}</dd></div>)}</dl></section>
        <section className={panelClass+" p-5 sm:p-6"}><h2 className="text-lg font-semibold">Notas</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#52645a]">{client.notes||"Sin notas."}</p></section>
      </div>
      <div className="space-y-5">
        <section className={panelClass}><h2 className="border-b border-[#e0e6df] p-5 text-lg font-semibold">Expedientes</h2>{cases.error?<p role="alert" className="p-5 text-sm text-red-700">No se pudieron cargar.</p>:!cases.data?.length?<EmptyState title="Sin expedientes asociados"/>:<ul className="divide-y divide-[#e0e6df]">{cases.data.map(cs=><li key={cs.id} className="px-5 py-4"><p className="text-xs text-[#63756b]">{cs.reference}</p><p className="mt-1 text-sm font-medium">{cs.title}</p><p className="mt-1 text-xs text-[#63756b]">{cs.archived_at?"Archivado":caseStatusLabels[cs.status]??cs.status}</p></li>)}</ul>}</section>
        <section className={panelClass}><h2 className="border-b border-[#e0e6df] p-5 text-lg font-semibold">Documentos</h2>{docs.error?<p role="alert" className="p-5 text-sm text-red-700">No se pudieron cargar.</p>:!docs.data?.length?<EmptyState title="Sin documentos asociados"/>:<ul className="divide-y divide-[#e0e6df]">{docs.data.map(doc=><li key={doc.id} className="px-5 py-4"><p className="text-sm font-medium">{doc.display_name}</p><p className="mt-1 text-xs text-[#63756b]">{doc.case_id?"Documento de expediente":"Documento directo"}{doc.archived_at?" · Archivado":""}</p></li>)}</ul>}</section>
      </div>
    </div>
  </WorkspaceShell>;
}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<LoadState/>}><Content params={params}/></Suspense>;}
