// Reúne las clases y piezas pequeñas que comparten las pantallas privadas, como cabeceras, botones,
// campos y estados vacíos.

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { clientStatusLabels, type ClientStatus } from "@/lib/clients/model";

// Las acciones, campos y paneles usan estas clases comunes para que las pantallas se vean y respondan igual.
export const primaryClass = "app-button app-button-primary";
export const secondaryClass = "app-button app-button-secondary";
export const destructiveClass = "app-button app-button-destructive";
export const inputClass = "app-input";
export const panelClass = "app-panel";
export const statusClass = "app-status";
export const errorClass = "app-feedback app-feedback-error";
export const successClass = "app-feedback app-feedback-success";

// Las tablas anchas se desplazan dentro del panel, también al enfocarlas con el teclado.
export function TableViewport({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="min-w-0 overflow-x-auto focus-visible:-outline-offset-2">
      {children}
    </div>
  );
}

// La marca de archivo prevalece sobre el estado comercial del cliente.
export function ClientStatusBadge({ status, archived }: { status: ClientStatus; archived?: boolean }) {
  const color = archived ? "bg-app-muted text-app-secondary" :
    status === "active" ? "bg-success-surface text-success-foreground" :
    status === "prospect" ? "bg-warning-surface text-warning-foreground" : "bg-app-muted text-app-secondary";
  return <span className={`${statusClass} ${color}`}>{archived ? "Archivado" : clientStatusLabels[status]}</span>;
}

// La cabecera admite un título, una descripción y, a la derecha, las acciones que aporta la página.
export function Heading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-app-border pb-4">
      <div className="min-w-0">
        <h1 className="text-[1.65rem] font-semibold leading-tight tracking-[-0.035em] break-words sm:text-[1.8rem]">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-prose text-sm leading-6 text-app-subtle">{description}</p>}
      </div>
      {children}
    </header>
  );
}

// El mismo bloque explica cuándo no hay datos y puede enlazar a la acción que permite continuar.
export function EmptyState({ title, text, href, action }: { title: string; text?: string; href?: string; action?: string }) {
  return (
    <div className="px-5 py-8 text-center sm:px-7">
      <h2 className="text-base font-medium text-app-foreground">{title}</h2>
      {text && <p className="mx-auto mt-1.5 max-w-prose text-sm leading-6 text-app-subtle">{text}</p>}
      {href && action && <Link href={href} className={secondaryClass + " mt-4"}>{action}</Link>}
    </div>
  );
}

// El estado de carga se anuncia como mensaje de estado mientras el servidor prepara el contenido.
function LoadingLabel() {
  return (
    <span className="inline-flex items-center gap-2.5 text-sm text-app-subtle">
      <LoaderCircle size={16} className="text-app-accent motion-safe:animate-spin" aria-hidden="true" />
      Cargando…
    </span>
  );
}

export function LoadState() {
  return <main role="status" className="min-h-screen bg-app-background px-5 py-6 sm:px-8"><LoadingLabel /></main>;
}

export function PanelLoadState() {
  return <div role="status" className={panelClass + " px-5 py-4"}><LoadingLabel /></div>;
}
