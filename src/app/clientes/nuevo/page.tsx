// Abre el formulario de alta de cliente dentro del despacho autenticado. La lógica de guardado se
// comparte con la edición.

import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/workspace";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { Heading, LoadState } from "@/components/workspace/ui";
import { ClientForm } from "../client-form";
// El alta usa el formulario compartido sin datos iniciales, una vez comprobado el acceso al despacho.
async function Content(){
  const {workspace}=await requireWorkspace();
  return <WorkspaceShell workspace={workspace}><Link href="/clientes" className="mb-5 inline-flex items-center gap-2 text-sm text-app-accent hover:underline"><ArrowLeft size={16}/> Clientes</Link><Heading title="Nuevo cliente" description="Completa los datos del cliente. Los campos con * son obligatorios."/><ClientForm/></WorkspaceShell>;
}
export default function Page(){return <Suspense fallback={<LoadState/>}><Content/></Suspense>;}
