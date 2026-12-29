// Muestra una selección de las tareas del expediente y el número de actuaciones abiertas. Enlaza al
// listado filtrado cuando hay más tareas.

import Link from "next/link";

import {
  ListTodo,
  Plus,
  ArrowRight,
} from "lucide-react";

import {
  panelClass,
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

import {
  TaskSummaryList,
} from "@/components/workspace/task-summary-list";

import {
  type TaskListRow,
} from "@/lib/tasks/model";

interface Props {
  caseId: string;
  tasks: TaskListRow[];
  editable: boolean;
  total: number;
  openCount: number;
  renderedAt: string;
}

// Los contadores describen el expediente completo, aunque el resumen solo muestra una parte
// de sus actuaciones.
export function CaseTasks({
  caseId,
  tasks,
  editable,
  total,
  openCount,
  renderedAt,
}: Props) {
  return (
    <section
      id="tareas"
      className={panelClass + " overflow-hidden"}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border p-5">
        <div>
          <div className="flex items-center gap-2">
            <ListTodo
              size={20}
              className="text-app-accent"
            />

            <h2 className="font-semibold">
              Tareas y actuaciones
            </h2>
          </div>

          <p className="mt-1 text-xs text-app-subtle">
            {total} actuaciones · {openCount} abiertas
          </p>
        </div>

        {editable && (
          <Link
            href={`/tareas/nueva?case=${caseId}`}
            className={primaryClass}
          >
            <Plus size={17} />
            Nueva tarea
          </Link>
        )}
      </header>

      <TaskSummaryList
        tasks={tasks.map((task) => ({
          ...task,
          canModify: editable,
        }))}
        renderedAt={renderedAt}
        emptyMessage="Este expediente todavía no tiene tareas asociadas."
      />

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border p-4">
        <p className="text-xs text-app-subtle">
          {!editable
            ? "Expediente en modo de solo lectura."
            : `Mostrando ${tasks.length} de ${total} actuaciones.`}
        </p>

        <Link
          href={`/tareas?case=${caseId}`}
          className={secondaryClass}
        >
          Ver todas
          <ArrowRight size={16} />
        </Link>
      </footer>
    </section>
  );
}