// Carga el cliente del despacho y abre el formulario de edición con su versión actual. La ficha debe
// estar disponible para poder editarla.

import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspace";
import { type Client } from "@/lib/clients/model";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { Heading, LoadState } from "@/components/workspace/ui";
import { ClientForm } from "../../client-form";
// La edición vuelve a cargar la ficha en el servidor y usa esos datos para rellenar el formulario.
async function Content({params}:{params:Promise<{id:string}>}){
  const {workspace,supabase}=await requireWorkspace();
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success) notFound();
  const {data,error}=await supabase.from("clients").select("*").eq("id",id).eq("org_id",workspace.orgId).maybeSingle();
  if(error)throw new Error("No se pudo cargar el cliente");
  if(!data)notFound();
  const client=data as Client;
  // Un cliente archivado sigue disponible para consulta. La ficha ofrece la opción de restaurarlo antes de editar.
  if(client.archived_at)redirect("/clientes/"+id);
  return <WorkspaceShell workspace={workspace}><Link href={"/clientes/"+id} className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"><ArrowLeft size={16}/> Volver a la ficha</Link><Heading title="Editar cliente" description={client.name}/><ClientForm client={client}/></WorkspaceShell>;
}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<LoadState/>}><Content params={params}/></Suspense>;}
