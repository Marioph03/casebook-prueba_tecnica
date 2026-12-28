// Reúne las clases y piezas pequeñas que comparten las pantallas privadas, como cabeceras, botones,
// campos y estados vacíos.

import Link from "next/link";
import type { ReactNode } from "react";
import { clientStatusLabels, type ClientStatus } from "@/lib/clients/model";

// Las acciones, campos y paneles usan estas clases comunes para que las pantallas se vean y respondan igual.
export const primaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#20563e] px-4 py-2 text-sm font-medium text-white hover:bg-[#174737] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-control disabled:opacity-50";
export const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-app-border bg-app-surface px-4 py-2 text-sm font-medium text-app-foreground hover:bg-app-muted focus-visible:outline-2 focus-visible:outline-app-control disabled:opacity-50";
export const inputClass = "h-11 w-full rounded-lg border border-app-input bg-app-surface px-3 text-sm text-app-foreground outline-none focus:border-app-control focus:ring-2 focus:ring-app-control/15";
export const panelClass = "rounded-xl border border-app-border bg-app-surface";

// La marca de archivo prevalece sobre el estado comercial del cliente.
export function ClientStatusBadge({ status, archived }: { status: ClientStatus; archived?: boolean }) {
  const color = archived ? "bg-app-muted text-app-secondary" :
    status === "active" ? "bg-success-surface text-success-foreground" :
    status === "prospect" ? "bg-warning-surface text-warning-foreground" : "bg-app-muted text-app-secondary";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-medium " + color}>{archived ? "Archivado" : clientStatusLabels[status]}</span>;
}

// La cabecera admite un título, una descripción y, a la derecha, las acciones que aporta la página.
export function Heading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-2 text-sm text-app-subtle">{description}</p>}</div>{children}</div>;
}

// El mismo bloque explica cuándo no hay datos y puede enlazar a la acción que permite continuar.
export function EmptyState({ title, text, href, action }: { title: string; text?: string; href?: string; action?: string }) {
  return <div className="px-5 py-12 text-center"><h2 className="text-base font-semibold">{title}</h2>{text && <p className="mx-auto mt-2 max-w-md text-sm text-app-subtle">{text}</p>}{href && action && <Link href={href} className={primaryClass + " mt-5"}>{action}</Link>}</div>;
}
// El estado de carga se anuncia como mensaje de estado mientras el servidor prepara el contenido.
export function LoadState() { return <main role="status" className="min-h-screen bg-app-background p-8 text-sm text-app-subtle">Cargando…</main>; }

export function PanelLoadState() {
  return <div role="status" className={panelClass + " p-6 text-sm text-app-subtle"}>Cargando…</div>;
}
