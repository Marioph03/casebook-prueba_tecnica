// Muestra la entrada a LexDesk. El formulario envía las credenciales al servidor y la página presenta
// las opciones de acceso al despacho.

import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { BrandMark } from "@/components/workspace/brand-mark";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Acceso | LexDesk",
  description: "Accede al espacio de trabajo de tu despacho.",
};

// La página presenta el acceso a LexDesk. El formulario se ocupa del envío y de mostrar la respuesta del servidor.
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8 sm:px-8 sm:py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-lg border border-app-border bg-app-surface md:grid-cols-[14.5rem_minmax(0,1fr)]">
        <div className="flex items-center justify-between gap-4 bg-brand-deep px-5 py-5 text-brand-foreground md:flex-col md:items-start md:px-7 md:py-8">
          <BrandMark />
          <p className="flex items-center gap-2 text-xs leading-5 text-brand-muted md:border-t md:border-brand-border md:pt-4">
            <LockKeyhole size={15} strokeWidth={1.7} aria-hidden="true" />
            Acceso privado
          </p>
        </div>
        <section aria-labelledby="login-heading" className="min-w-0 px-5 py-7 sm:px-9 sm:py-9 md:px-11">
          <div className="mx-auto max-w-sm">
            <h1 id="login-heading" className="mb-6 text-[1.75rem] font-semibold leading-tight tracking-[-0.035em]">
              Iniciar sesión
            </h1>
            <LoginForm />
            <p className="mt-6 border-t border-app-border pt-4 text-xs leading-5 text-app-subtle">
              Entorno de demostración. Utiliza únicamente datos ficticios.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
