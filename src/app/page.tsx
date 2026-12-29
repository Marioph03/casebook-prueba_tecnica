// Inicio reúne las actuaciones y la actividad del despacho en el mismo contexto autenticado.

import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/workspace";
import { dashboardSchedule } from "@/lib/dashboard/schedule";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { AssistantShortcut } from "@/components/workspace/assistant-shortcut";
import { DashboardTasks } from "@/components/workspace/dashboard-tasks";
import { RecentActivity, RecentCases, RecentClients } from "@/components/workspace/dashboard-records";
import { LoadState, PanelLoadState, primaryClass, secondaryClass } from "@/components/workspace/ui";

// Estas acciones enlazan con los formularios existentes desde la cabecera del panel.
const quickActions = [
  { href: "/clientes/nuevo", label: "Nuevo cliente" },
  { href: "/documentos/nuevo", label: "Nuevo documento" },
  { href: "/tareas/nueva", label: "Nueva tarea" },
];

async function HomeContent() {
  const context = await requireWorkspace();
  // El saludo, los vencimientos y la agenda deben partir del mismo instante en Madrid.
  const now = new Date();
  const schedule = dashboardSchedule(now);

  return (
    <WorkspaceShell workspace={context.workspace}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-app-border pb-4">
          <div className="min-w-0">
            <time dateTime={schedule.today} className="block text-xs font-medium text-app-subtle first-letter:uppercase">
              {schedule.dateLabel}
            </time>
            <h1 className="mt-1 text-[1.65rem] font-semibold leading-tight tracking-[-0.035em] break-words sm:text-[1.8rem]">
              {schedule.greeting}, {context.workspace.name}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-app-subtle">Revisa los vencimientos y las próximas actuaciones de tu despacho.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/expedientes/nuevo" className={primaryClass}><Plus size={16} aria-hidden="true" /> Nuevo expediente</Link>
            {quickActions.map(({ href, label }) => <Link key={href} href={href} className={secondaryClass}>{label}</Link>)}
          </div>
        </header>

        <Suspense fallback={<PanelLoadState />}>
          <DashboardTasks {...context} now={now} />
        </Suspense>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <Suspense fallback={<PanelLoadState />}>
            <RecentCases {...context} />
          </Suspense>
          <Suspense fallback={<PanelLoadState />}>
            <RecentActivity {...context} />
          </Suspense>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <AssistantShortcut />
          <Suspense fallback={<PanelLoadState />}>
            <RecentClients {...context} />
          </Suspense>
        </div>
      </div>
    </WorkspaceShell>
  );
}

export default function Home() {
  return <Suspense fallback={<LoadState />}><HomeContent /></Suspense>;
}
