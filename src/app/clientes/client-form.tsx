// Comparte los campos y avisos de alta y edición de clientes. Si el servidor detecta coincidencias, el
// formulario pide revisarlas antes de continuar.

"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Save } from "lucide-react";
import { inputClass, panelClass, primaryClass, secondaryClass } from "@/components/workspace/ui";
import { type Client } from "@/lib/clients/model";
import { saveClient, type ClientActionState } from "./actions";

const initialState:ClientActionState={error:null};

// El formulario sirve para altas y ediciones. Sus campos conservan lo escrito si el servidor encuentra un problema.
export function ClientForm({client}:{client?:Client}) {
  const [state,action,pending]=useActionState(saveClient,initialState);
  const [confirm,setConfirm]=useState(false);
  const [values,setValues]=useState({
    type:client?.type??"individual",name:client?.name??"",status:client?.status??"active",
    email:client?.email??"",phone:client?.phone??"",tax_id:client?.tax_id??"",
    address:client?.address??"",city:client?.city??"",notes:client?.notes??"",
  });
  // Si se cambia un campo después de revisar duplicados, hay que confirmar de nuevo las coincidencias.
  const update=(key:keyof typeof values,value:string)=>{
    setValues(prev=>({...prev,[key]:value}));
    setConfirm(false);
  };
  const errorFor=(key:keyof typeof values)=>state.fields?.[key]?.[0];
  // Los campos de texto usan el mismo patrón para asociar la etiqueta y el error a su entrada.
  const textField=(key:"name"|"email"|"phone"|"tax_id"|"address"|"city", label:string,max:number,
    type="text",required=false)=>(
    <div><label htmlFor={key} className="mb-2 block text-sm font-medium">{label}{required?" *":""}</label>
      <input id={key} name={key} type={type} required={required} maxLength={max} value={values[key]}
        onChange={e=>update(key,e.target.value)} aria-invalid={Boolean(errorFor(key))}
        aria-describedby={errorFor(key)?key+"-error":undefined} className={inputClass}/>
      {errorFor(key)&&<p id={key+"-error"} className="mt-1 text-xs text-danger-foreground">{errorFor(key)}</p>}
    </div>
  );
  return <form action={action} className="max-w-3xl space-y-5">
    {client&&<><input type="hidden" name="id" value={client.id}/><input type="hidden" name="version" value={client.version}/></>}
    <section className={panelClass+" p-5 sm:p-7"}>
      <h2 className="mb-5 text-lg font-semibold">Identificación</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label htmlFor="type" className="mb-2 block text-sm font-medium">Tipo de cliente *</label><select id="type" name="type" value={values.type} onChange={e=>update("type",e.target.value)} className={inputClass}><option value="individual">Persona física</option><option value="company">Persona jurídica</option></select></div>
        <div><label htmlFor="status" className="mb-2 block text-sm font-medium">Estado *</label><select id="status" name="status" value={values.status} onChange={e=>update("status",e.target.value)} className={inputClass}><option value="active">Activo</option><option value="prospect">Potencial</option><option value="inactive">Inactivo</option></select></div>
        <div className="sm:col-span-2">{textField("name",values.type==="company"?"Razón social":"Nombre completo",150,"text",true)}</div>
        {textField("tax_id","Identificador fiscal ficticio",32)}
      </div>
    </section>
    <section className={panelClass+" p-5 sm:p-7"}>
      <h2 className="mb-5 text-lg font-semibold">Datos de contacto</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        {textField("email","Correo electrónico",254,"email")}
        {textField("phone","Teléfono",25,"tel")}
        {textField("city","Ciudad",100)}
        <div className="sm:col-span-2">{textField("address","Dirección ficticia",250)}</div>
      </div>
    </section>
    <section className={panelClass+" p-5 sm:p-7"}><label htmlFor="notes" className="mb-3 block text-base font-semibold">Notas</label>
      <textarea aria-invalid={Boolean(errorFor("notes"))} aria-describedby={errorFor("notes") ? "notes-error" : undefined} id="notes" name="notes" rows={4} maxLength={4000} value={values.notes} onChange={e=>update("notes",e.target.value)} className={inputClass+" h-auto resize-y py-3"}/>
      {errorFor("notes") && <p id="notes-error" className="mt-1 text-xs text-danger-foreground">{errorFor("notes")}</p>}
      <p className="mt-2 text-right text-xs text-app-subtle">{values.notes.length}/4000</p>
    </section>
    {state.error && <div role="alert" className="rounded-lg border border-warning-border bg-warning-surface p-4 text-sm text-warning-foreground">
      <p>{state.error}</p>
      {!!state.duplicates?.length && <><ul className="mt-3 list-disc space-y-1 pl-5">{state.duplicates.map(item=><li key={item.id}><Link href={"/clientes/"+item.id} className="underline">{item.name}{item.archived_at?" (archivado)":""}</Link></li>)}</ul><label className="mt-4 flex gap-2"><input type="checkbox" name="confirm_duplicate" value="yes" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> He revisado las coincidencias y quiero continuar.</label></>}
    </div>}
    <div className="flex flex-wrap justify-end gap-3"><Link href={client?"/clientes/"+client.id:"/clientes"} className={secondaryClass}>Cancelar</Link><button type="submit" disabled={pending} className={primaryClass}>{pending?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>} {pending?"Guardando…":"Guardar cliente"}</button></div>
  </form>;
}
