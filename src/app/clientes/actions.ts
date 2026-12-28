// Valida altas y ediciones de clientes, avisa de posibles duplicados y aplica las operaciones de
// archivo dentro del despacho autenticado.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspace";

export type ClientActionState = {
  error: string | null;
  fields?: Record<string, string[] | undefined>;
  duplicates?: {id: string; name: string; archived_at: string | null}[];
};

// La validación del servidor fija los límites del formulario y permite dejar vacíos los datos opcionales.
const schema = z.object({
  type: z.enum(["individual","company"]),
  name: z.string().trim().min(1,"El nombre es obligatorio").max(150),
  tax_id: z.string().trim().max(32),
  email: z.union([z.literal(""),z.string().trim().email("Correo no válido").max(254)]),
  phone: z.string().trim().max(25),
  address: z.string().trim().max(250),
  city: z.string().trim().max(100),
  status: z.enum(["prospect","active","inactive"]),
  notes: z.string().trim().max(4000),
});
const idSchema = z.string().uuid();
const versionSchema = z.coerce.number().int().min(1);

// El mismo formulario da de alta un cliente o actualiza una ficha, según venga o no su identificador.
export async function saveClient(_state:ClientActionState, form:FormData):Promise<ClientActionState> {
  const {supabase,workspace}=await requireWorkspace();
  const rawId = form.get("id");
  const isEditing = typeof rawId === "string" && rawId !== "";
  const id = isEditing ? idSchema.safeParse(rawId) : null;
  const version = isEditing ? versionSchema.safeParse(form.get("version")) : null;
  if (isEditing && (!id?.success || !version?.success)) return {error:"Registro no válido."};

  const parsed = schema.safeParse(Object.fromEntries(
    Object.keys(schema.shape).map(key=>[key,form.get(key)]),
  ));
  if (!parsed.success) return {error:"Revisa los campos indicados.", fields:parsed.error.flatten().fieldErrors};
  const data = parsed.data;
  const idValue = id?.success ? id.data : null;
  const versionValue = version?.success ? version.data : null;
  // Antes de editar se comprueba que la ficha siga disponible y que conserve la versión que vio el usuario.
  if (idValue) {
    const {data:existing,error} = await supabase.from("clients").select("id,version,archived_at").eq("org_id",workspace.orgId).eq("id",idValue).maybeSingle();
    if(error || !existing || existing.archived_at) return {error:"El cliente no está disponible para su edición."};
    if(existing.version !== versionValue) return {error:"El registro ha cambiado. Recarga la página antes de editar."};
  }

  // Buscamos coincidencias en el despacho y excluimos la propia ficha al editar. El usuario puede continuar tras revisarlas.
  const {data:duplicates,error:duplicateError} = await supabase.rpc("find_client_duplicates",{
    p_org_id:workspace.orgId,p_exclude:idValue,p_name:data.name,p_email:data.email,
    p_phone:data.phone,p_tax_id:data.tax_id,
  });
  if(duplicateError) return {error:"No se pudo verificar si existen clientes coincidentes. Inténtalo de nuevo."};
  if(Array.isArray(duplicates) && duplicates.length && form.get("confirm_duplicate") !== "yes") {
    return {error:"Ya existen clientes con datos similares. Revisa las coincidencias antes de guardar.", duplicates};
  }
  const payload = {
    type:data.type,name:data.name,status:data.status,tax_id:data.tax_id||null,email:data.email.toLowerCase()||null,
    phone:data.phone||null,address:data.address||null,city:data.city||null,notes:data.notes||null,
  };
  // La escritura comprueba también la versión para evitar sobrescribir cambios hechos después de la lectura.
  if(idValue && versionValue !== null) {
    const {data:updated,error} = await supabase.from("clients").update(payload).eq("org_id",workspace.orgId).eq("id",idValue).eq("version",versionValue).is("archived_at",null).select("id").maybeSingle();
    if(error || !updated) return {error:"No se pudo guardar el cambio. Puede que el cliente se haya modificado; recarga e inténtalo de nuevo."};
    revalidatePath("/");
    revalidatePath("/clientes");
    revalidatePath("/clientes/"+idValue);
    redirect("/clientes/"+idValue);
  }
  const {data:created,error} = await supabase.from("clients").insert({org_id:workspace.orgId,...payload}).select("id").single();
  if(error || !created) return {error:"No se pudo crear el cliente. Inténtalo de nuevo."};
  revalidatePath("/");
  revalidatePath("/clientes");
  redirect("/clientes/"+created.id);
}

// Archivar conserva la ficha y registra la fecha. Restaurar borra esa marca y devuelve el cliente al listado habitual.
export async function setClientArchive(_state:ClientActionState, form:FormData):Promise<ClientActionState> {
  const {supabase,workspace}=await requireWorkspace();
  const id=idSchema.safeParse(form.get("id"));
  const version=versionSchema.safeParse(form.get("version"));
  const archived=form.get("archive");
  if(!id.success || !version.success || !["yes","no"].includes(String(archived))) return {error:"Acción no válida."};
  const {data,error}=await supabase.from("clients").update({archived_at:archived==="yes"?new Date().toISOString():null})
    .eq("org_id",workspace.orgId).eq("id",id.data).eq("version",version.data).select("id").maybeSingle();
  // La base impide archivar clientes con expedientes activos. Aquí se traduce ese motivo para quien usa la ficha.
  if(error?.message.includes("Client has active cases")) return {error:"No puedes archivar un cliente con expedientes activos. Ciérralos primero."};
  if(error || !data) return {error:"No se pudo cambiar el estado. Recarga la ficha e inténtalo de nuevo."};
  revalidatePath("/");
  revalidatePath("/clientes");
  revalidatePath("/clientes/"+id.data);
  redirect("/clientes/"+id.data);
}
