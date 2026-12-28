// Reúne los datos del cliente, sus expedientes y sus documentos. El estado de archivo determina qué
// acciones se ofrecen en la ficha.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Pencil } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/workspace";
import { type Client, clientTypeLabels, caseStatusLabels, shortDate } from "@/lib/clients/model";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { RelatedDocuments } from "@/components/workspace/related-documents";
import { ClientStatusBadge, EmptyState, Heading, LoadState, PanelLoadState, panelClass, secondaryClass } from "@/components/workspace/ui";
import { ArchiveAction } from "./archive-action";

// La ficha solo puede abrirse con un identificador válido y un cliente del despacho actual.
async function Content({params}:{params:Promise<{id:string}>}){
  const {workspace,supabase}=await requireWorkspace();
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success) notFound();
  // La ficha y sus expedientes se consultan en paralelo. La documentación carga en su propio panel.
  const [clientResult,cases]=await Promise.all([
    supabase.from("clients").select("*").eq("id",id).eq("org_id",workspace.orgId).maybeSingle(),
    supabase.from("cases").select("id,reference,title,status,archived_at").eq("org_id",workspace.orgId).eq("client_id",id).order("updated_at",{ascending:false}).limit(25),
  ]);
  if(clientResult.error) throw new Error("No se pudo cargar el cliente");
  if(!clientResult.data) notFound();
  const client=clientResult.data as Client;
  // La ficha agrupa los datos de contacto y las fechas para presentar todos los campos con el mismo formato.
  const fields=[["Tipo",clientTypeLabels[client.type]],["Correo",client.email],["Teléfono",client.phone],["Identificador ficticio",client.tax_id],["Ciudad",client.city],["Dirección",client.address],["Creado",shortDate(client.created_at)],["Actualizado",shortDate(client.updated_at)]];
  return <WorkspaceShell workspace={workspace}>
    <Link href="/clientes" className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"><ArrowLeft size={16}/> Clientes</Link>
    <Heading title={client.name}><div className="flex flex-wrap items-start gap-2"><ClientStatusBadge status={client.status} archived={!!client.archived_at}/>{!client.archived_at&&<Link href={"/clientes/"+id+"/editar"} className={secondaryClass}><Pencil size={17}/> Editar</Link>}<ArchiveAction id={id} version={client.version} archived={!!client.archived_at}/></div></Heading>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="space-y-5">
        <section className={panelClass+" p-5 sm:p-6"}><h2 className="text-lg font-semibold">Datos del cliente</h2><dl className="mt-5 grid gap-5 sm:grid-cols-2">{fields.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs text-app-subtle">{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value||"—"}</dd></div>)}</dl></section>
        <section className={panelClass+" p-5 sm:p-6"}><h2 className="text-lg font-semibold">Notas</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-app-secondary">{client.notes||"Sin notas."}</p></section>
      </div>
      <div className="space-y-5">
        <section className={panelClass}><h2 className="border-b border-app-border p-5 text-lg font-semibold">Expedientes</h2>{cases.error?<p role="alert" className="p-5 text-sm text-danger-foreground">No se pudieron cargar.</p>:!cases.data?.length?<EmptyState title="Sin expedientes asociados"/>:<ul className="divide-y divide-app-border">{cases.data.map(cs=><li key={cs.id} className="px-5 py-4"><p className="text-xs text-app-subtle">{cs.reference}</p><p className="mt-1 text-sm font-medium">{cs.title}</p><p className="mt-1 text-xs text-app-subtle">{cs.archived_at?"Archivado":caseStatusLabels[cs.status]??cs.status}</p></li>)}</ul>}</section>
      </div>
    </div>
    <div className="mt-6">
      <Suspense fallback={<PanelLoadState />}>
        <RelatedDocuments
          clientId={client.id}
          canUpload={!client.archived_at}
        />
      </Suspense>
    </div>
  </WorkspaceShell>;
}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<LoadState/>}><Content params={params}/></Suspense>;}
