// Muestra la entrada a LexDesk. El formulario envía las credenciales al servidor y la página presenta
// las opciones de acceso al despacho.

import type { Metadata } from "next";
import { BookOpen, Fingerprint, FolderClosed } from "lucide-react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Acceso | LexDesk",
  description: "Accede al espacio de trabajo de tu despacho.",
};

// La página presenta el acceso a LexDesk. El formulario se ocupa del envío y de mostrar la respuesta del servidor.
export default function LoginPage() {
  return (
    <main className="min-h-screen bg-app-background text-app-foreground lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="hidden min-h-screen flex-col justify-between bg-[#142d27] p-12 text-[#f5f5ee] lg:flex xl:p-16">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-app-selected text-app-foreground">
            <BookOpen size={23} strokeWidth={1.8} />
          </span>
          <span className="text-xl font-semibold tracking-tight">LexDesk</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-5xl font-semibold leading-[1.13] tracking-[-0.045em] xl:text-6xl">
            El trabajo de tu despacho, organizado.
          </h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-[#c2d0c6]">
            Un espacio para gestionar clientes, expedientes y documentos jurídicos.
          </p>
          <div className="mt-12 flex items-center gap-3 border-t border-white/15 pt-6 text-sm text-[#c2d0c6]">
            <FolderClosed size={20} aria-hidden="true" />
            <span>Tu información, en un único espacio de trabajo.</span>
          </div>
        </div>
        <p className="text-sm text-[#aebfb4]">LexDesk · Gestión jurídica</p>
      </aside>

      <section className="flex min-h-screen flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-[410px]">
          <div className="mb-9 flex items-center gap-2 lg:hidden">
            <BookOpen size={25} className="text-success-foreground" />
            <span className="text-xl font-semibold tracking-tight">LexDesk</span>
          </div>
          <div className="mb-8">
            <p className="mb-3 text-sm font-medium text-success-foreground">Espacio de trabajo</p>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Iniciar sesión</h2>
            <p className="mt-3 text-sm leading-6 text-app-subtle">
              Introduce las credenciales de tu despacho para continuar.
            </p>
          </div>

          <LoginForm />

          <div className="mt-8 flex gap-3 border-t border-app-border pt-5 text-xs leading-5 text-app-subtle">
            <Fingerprint size={19} className="mt-0.5 shrink-0 text-success-foreground" aria-hidden="true"/>
            <p>Entorno de demostración. Utiliza únicamente datos ficticios. El acceso está reservado a usuarios autorizados.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
