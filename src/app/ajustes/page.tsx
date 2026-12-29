// Presenta el perfil y la apariencia del usuario dentro del área privada. La página puede mostrar
// también el resultado de confirmar el nuevo correo.

import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { Heading, LoadState, panelClass } from "@/components/workspace/ui";
import { requireWorkspace } from "@/lib/auth/workspace";
import { ProfileForm } from "./profile-form";
import { ThemePicker } from "./theme-picker";

interface Props {
  searchParams: Promise<{ correo?: string }>;
}

// La ruta de confirmación de correo vuelve a Ajustes con un código. Aquí se traduce a un mensaje
// conocido, sin mostrar texto arbitrario de la URL.
const emailMessages = {
  confirmado: "Correo actualizado.",
  pendiente: "Si todavía queda algún enlace de confirmación, ábrelo desde el navegador en el que solicitaste el cambio.",
  error: "No se pudo confirmar el correo. Abre el enlace desde el navegador en el que solicitaste el cambio o vuelve a solicitarlo.",
};

// Carga el perfil usando la sesión y convierte el resultado del enlace de correo en un mensaje legible.
async function SettingsContent({ searchParams }: Props) {
  const [{ workspace }, params] = await Promise.all([requireWorkspace(), searchParams]);
  const emailStatus = params.correo;
  const emailNotice =
    emailStatus === "confirmado" || emailStatus === "pendiente" || emailStatus === "error"
      ? emailMessages[emailStatus]
      : null;

  return (
    <WorkspaceShell workspace={workspace}>
      <Heading title="Ajustes" />
      <div className="grid max-w-5xl items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="profile-heading" className={panelClass + " space-y-4 p-5 sm:p-6"}>
          <h2 id="profile-heading" className="text-lg font-semibold">Perfil</h2>
          {emailNotice && (
            <p
              role={emailStatus === "error" ? "alert" : "status"}
              className={`rounded-lg px-3 py-2 text-sm ${
                emailStatus === "error"
                  ? "bg-danger-surface text-danger-foreground"
                  : "bg-info-surface text-info-foreground"
              }`}
            >
              {emailNotice}
            </p>
          )}
          <ProfileForm name={workspace.name} email={workspace.email} />
        </section>

        <section aria-labelledby="appearance-heading" className={panelClass + " space-y-4 p-5 sm:p-6"}>
          <h2 id="appearance-heading" className="text-lg font-semibold">Apariencia</h2>
          <ThemePicker />
          <p className="text-sm text-app-subtle">El tema se guarda en este navegador.</p>
        </section>
      </div>
    </WorkspaceShell>
  );
}

export default function SettingsPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadState />}><SettingsContent searchParams={searchParams} /></Suspense>;
}
