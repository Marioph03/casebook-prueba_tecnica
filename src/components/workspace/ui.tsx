import Link from "next/link";
import type { ReactNode } from "react";
import { clientStatusLabels, type ClientStatus } from "@/lib/clients/model";

// Las acciones, campos y paneles usan estas clases comunes para que las pantallas se vean y respondan igual.
export const primaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#20563e] px-4 py-2 text-sm font-medium text-white hover:bg-[#174737] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50";
export const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#dce4da] bg-white px-4 py-2 text-sm font-medium text-[#23372e] hover:bg-[#f0f4ee] focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-50";
export const inputClass = "h-11 w-full rounded-lg border border-[#d4dfd4] bg-white px-3 text-sm text-[#182b25] outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15";
export const panelClass = "rounded-xl border border-[#e0e6df] bg-white";

// La marca de archivo prevalece sobre el estado comercial del cliente.
export function ClientStatusBadge({ status, archived }: { status: ClientStatus; archived?: boolean }) {
  const color = archived ? "bg-neutral-100 text-neutral-700" :
    status === "active" ? "bg-emerald-50 text-emerald-800" :
    status === "prospect" ? "bg-amber-50 text-amber-800" : "bg-neutral-100 text-neutral-700";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-medium " + color}>{archived ? "Archivado" : clientStatusLabels[status]}</span>;
}

// La cabecera admite un título, una descripción y, a la derecha, las acciones que aporta la página.
export function Heading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-2 text-sm text-[#63756b]">{description}</p>}</div>{children}</div>;
}

// El mismo bloque explica cuándo no hay datos y puede enlazar a la acción que permite continuar.
export function EmptyState({ title, text, href, action }: { title: string; text?: string; href?: string; action?: string }) {
  return <div className="px-5 py-12 text-center"><h2 className="text-base font-semibold">{title}</h2>{text && <p className="mx-auto mt-2 max-w-md text-sm text-[#63756b]">{text}</p>}{href && action && <Link href={href} className={primaryClass + " mt-5"}>{action}</Link>}</div>;
}
// El estado de carga se anuncia como mensaje de estado mientras el servidor prepara el contenido.
export function LoadState() { return <main role="status" className="min-h-screen bg-[#f7f8f5] p-8 text-sm text-neutral-600">Cargando…</main>; }

export function PanelLoadState() {
  return <div role="status" className={panelClass + " p-6 text-sm text-[#63756b]"}>Cargando…</div>;
}
