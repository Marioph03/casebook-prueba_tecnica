// Envuelve las pantallas privadas con el menú y la información del despacho y de la sesión. La
// navegación destaca el apartado correspondiente a la ruta actual.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  UsersRound,
  BriefcaseBusiness,
  FolderOpen,
  ListTodo,
  CalendarDays,
  Sparkles,
  Settings,
  X,
} from "lucide-react";
import { logout } from "@/app/login/actions";
import { ASSISTANT_NAME, PRODUCT_NAME } from "@/lib/brand";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BrandMark } from "./brand-mark";
import { GlobalSearch } from "./global-search";

type Props = {
  workspace: { name: string; organizationName: string; role: "admin" | "lawyer" };
  children: ReactNode;
};
// Un solo listado define los destinos y los iconos del menú que comparten las pantallas privadas.
const primaryItems = [
  {
    href: "/",
    label: "Inicio",
    icon: LayoutDashboard,
  },
  {
    href: "/clientes",
    label: "Clientes",
    icon: UsersRound,
  },
  {
    href: "/expedientes",
    label: "Expedientes",
    icon: BriefcaseBusiness,
  },
  {
    href: "/documentos",
    label: "Documentos",
    icon: FolderOpen,
  },
  {
    href: "/tareas",
    label: "Tareas",
    icon: ListTodo,
  },
  {
    href: "/agenda",
    label: "Agenda",
    icon: CalendarDays,
  },
];

const assistant = { href: "/asistente", label: ASSISTANT_NAME, icon: Sparkles };
const settings = { href: "/ajustes", label: "Ajustes", icon: Settings };
const items = [...primaryItems, assistant, settings];
type NavigationItem = (typeof items)[number];

const detailLabels = new Map([["editar", "Edición"], ["nuevo", "Alta"], ["nueva", "Alta"]]);

// La estructura común coloca el menú, el despacho y la sesión alrededor del contenido de cada página.
export function WorkspaceShell({ workspace, children }: Props) {
  // La ruta actual permite mantener destacada una sección también en sus páginas de detalle y edición.
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const currentItem = items.find(({ href }) =>
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"))
  );
  const lastSegment = pathname.split("/").at(-1);
  const detail = currentItem && pathname !== currentItem.href
    ? detailLabels.get(lastSegment ?? "") ?? "Detalle"
    : null;

  // En móvil, Escape cierra el menú y devuelve el foco al botón que lo abrió. En escritorio,
  // el menú es permanente y ese botón queda oculto.
  function closeMenuWithEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || !menuOpen || !menuButton.current?.getClientRects().length) return;
    event.preventDefault();
    setMenuOpen(false);
    menuButton.current.focus();
  }

  function navigationLink({ href, label, icon: Icon }: NavigationItem) {
    const active = currentItem?.href === href;

    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={() => setMenuOpen(false)}
          className={`relative flex min-h-10 items-center gap-3 rounded-sm px-3 text-sm font-medium focus-visible:outline-brand-gold ${
            active
              ? "bg-brand-hover text-brand-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:bg-brand-gold"
              : "text-brand-muted hover:bg-brand-hover hover:text-brand-foreground"
          }`}
        >
          <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
          {label}
        </Link>
      </li>
    );
  }

  return (
    <div className="workspace min-h-screen md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-app-surface px-4 py-2 text-sm font-medium text-app-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <aside
        className="min-w-0 bg-brand-deep text-brand-foreground md:sticky md:top-0 md:flex md:h-dvh md:flex-col"
        onKeyDown={closeMenuWithEscape}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3 md:px-6 md:pt-7 md:pb-6">
          <Link href="/" aria-label={PRODUCT_NAME + ", inicio"} className="inline-flex rounded-sm focus-visible:outline-brand-gold">
            <BrandMark compactOnMobile />
          </Link>
          <button
            ref={menuButton}
            type="button"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm border border-brand-border hover:bg-brand-hover focus-visible:outline-brand-gold md:hidden"
            aria-controls="workspace-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
        <div id="workspace-menu" className={`${menuOpen ? "flex" : "hidden"} min-h-0 flex-1 flex-col md:flex`}>
          <nav aria-label="Navegación principal" className="px-4 pt-1 pb-4 md:flex-1 md:overflow-y-auto">
            <ul className="space-y-0.5">{primaryItems.map(navigationLink)}</ul>
            <ul className="mt-3 border-y border-brand-border py-3">{navigationLink(assistant)}</ul>
            <ul className="pt-3">{navigationLink(settings)}</ul>
          </nav>
          <div className="flex items-center gap-3 border-t border-brand-border px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium" title={workspace.name}>{workspace.name}</p>
              <p className="mt-0.5 truncate text-xs text-brand-muted" title={workspace.organizationName}>
                {workspace.organizationName}
              </p>
              <p className="mt-0.5 text-xs text-brand-muted">{workspace.role === "admin" ? "Administrador" : "Abogado"}</p>
            </div>
            <form action={logout}>
              <button
                type="submit"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="grid size-10 place-items-center rounded-sm text-brand-muted hover:bg-brand-hover hover:text-brand-foreground focus-visible:outline-brand-gold"
              >
                <LogOut size={18} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="border-b border-app-border bg-app-surface">
          <div className="mx-auto flex min-h-13 max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:px-7 lg:px-9">
            {currentItem && (
              <nav aria-label="Ubicación actual">
                <ol className="flex flex-wrap items-center gap-2 text-sm">
                  <li>
                    {detail ? (
                      <Link href={currentItem.href} className="rounded-sm font-medium text-app-accent hover:underline">
                        {currentItem.label}
                      </Link>
                    ) : (
                      <span aria-current="page" className="font-medium">{currentItem.label}</span>
                    )}
                  </li>
                  {detail && (
                    <li aria-current="page" className="flex items-center gap-2 text-app-subtle">
                      <ChevronRight size={14} aria-hidden="true" />
                      {detail}
                    </li>
                  )}
                </ol>
              </nav>
            )}
            <p className="order-last w-full text-xs leading-5 text-app-subtle xl:order-none xl:ml-auto xl:w-auto">
              Demostración · Utiliza únicamente datos ficticios.
            </p>
            <div className="ml-auto xl:ml-0">
              <GlobalSearch />
            </div>
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="mx-auto min-w-0 max-w-[1440px] px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
