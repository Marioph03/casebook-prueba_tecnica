"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  UsersRound,
  BriefcaseBusiness,
  FolderOpen,
  ListTodo,
  CalendarDays,
  Sparkles,
} from "lucide-react";
import { logout } from "@/app/login/actions";
import type { ReactNode } from "react";

type Props = {
  workspace: { name: string; organizationName: string; role: "admin" | "lawyer" };
  children: ReactNode;
};
// Un solo listado define los destinos y los iconos del menú que comparten las pantallas privadas.
const items = [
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
  {
    href: "/asistente",
    label: "LexDesk AI",
    icon: Sparkles,
  },
];

// La estructura común coloca el menú, el despacho y la sesión alrededor del contenido de cada página.
export function WorkspaceShell({ workspace, children }: Props) {
  // La ruta actual permite mantener destacada una sección también en sus páginas de detalle y edición.
  const pathname = usePathname();
  return (
    <div style={{ fontFamily: 'var(--font-geist-sans, Arial), Helvetica, sans-serif' }} className="min-h-screen bg-[#f7f8f5] text-[#182b25] md:grid md:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-[#e2e7df] bg-white px-4 py-4 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r md:p-5">
        <Link href="/" className="flex items-center gap-3 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-emerald-700">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#174737] text-white"><BookOpen size={22} strokeWidth={1.8}/></span>
          <span className="text-xl font-semibold tracking-tight">LexDesk</span>
        </Link>
        <div className="mt-5 min-w-0 border-y border-[#e2e7df] py-3 md:mt-8">
          <p className="truncate text-sm font-medium">{workspace.organizationName}</p>
          <p className="mt-1 text-xs text-[#63756b]">{workspace.role === "admin" ? "Administrador" : "Abogado"}</p>
        </div>
        <nav aria-label="Navegación principal" className="mt-3 flex flex-wrap gap-1 md:flex-col md:gap-1.5">
          {items.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={"flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-emerald-700 " +
                  (active ? "bg-[#e6efe7] text-[#20563e]" : "text-[#52645a] hover:bg-[#f1f5f0] hover:text-[#182b25]")}>
                <Icon size={19} strokeWidth={1.8}/>{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#e2e7df] pt-3 md:mt-auto">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e6efe7] text-sm font-semibold text-[#20563e]">{workspace.name.slice(0,1).toUpperCase()}</span>
            <span className="truncate text-sm font-medium">{workspace.name}</span>
          </div>
          <form action={logout}>
            <button type="submit" title="Cerrar sesión" aria-label="Cerrar sesión" className="grid size-9 place-items-center rounded-lg text-[#63756b] hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-emerald-700"><LogOut size={18}/></button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex min-h-14 items-center justify-end border-b border-[#e2e7df] bg-white px-5 text-xs text-[#63756b] sm:px-8">
          Entorno de demostración · Utiliza únicamente datos ficticios.
        </div>
        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
