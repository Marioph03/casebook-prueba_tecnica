// Presenta la acción de archivo o restauración de un cliente y comunica el resultado devuelto por el
// servidor.

"use client";
import { useActionState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
import { secondaryClass } from "@/components/workspace/ui";
import { setClientArchive, type ClientActionState } from "../actions";
const initialState:ClientActionState={error:null};
// Pide confirmación antes de archivar o restaurar. La versión enviada permite comprobar si la ficha cambió desde que se abrió.
export function ArchiveAction({id,version,archived}:{id:string;version:number;archived:boolean}){
  // Mientras el servidor guarda el cambio, se desactiva el botón para evitar otro envío.
  const [state,action,pending]=useActionState(setClientArchive,initialState);
  return <div><form action={action} onSubmit={e=>{if(!window.confirm(archived?"¿Restaurar este cliente?":"¿Archivar este cliente? No se eliminarán sus datos.")) e.preventDefault();}}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="version" value={version}/><input type="hidden" name="archive" value={archived?"no":"yes"}/>
    <button className={secondaryClass} disabled={pending} type="submit">{archived?<ArchiveRestore size={17}/>:<Archive size={17}/>} {archived?"Restaurar":"Archivar"}</button>
  </form>{state.error&&<p role="alert" className="mt-2 max-w-xs text-sm text-danger-foreground">{state.error}</p>}</div>;
}
