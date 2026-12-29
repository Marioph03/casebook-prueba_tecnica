// Muestra la entrada a Casebook. El formulario envía las credenciales al servidor y la página presenta
// las opciones de acceso al despacho.

import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { BrandMark } from "@/components/workspace/brand-mark";
import { PRODUCT_DESCRIPTOR, PRODUCT_TAGLINE } from "@/lib/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Acceso",
  description: "Accede al espacio de trabajo de tu despacho.",
};

// La página presenta el acceso a Casebook. El formulario se ocupa del envío y de mostrar la respuesta del servidor.
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8 sm:px-8 sm:py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-lg border border-app-border bg-app-surface md:grid-cols-[14.5rem_minmax(0,1fr)]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-app-border bg-app-background px-5 py-5 dark:border-brand-border dark:bg-brand-deep md:flex-col md:items-start md:border-r md:border-b-0 md:px-7 md:py-8">
          <div>
            <BrandMark surface="theme" />
            <p className="mt-4 text-sm leading-5 font-medium text-app-foreground dark:text-brand-foreground">{PRODUCT_TAGLINE}</p>
            <p lang="en" className="mt-2 text-xs leading-5 text-app-subtle dark:text-brand-muted">{PRODUCT_DESCRIPTOR}</p>
          </div>
          <p className="flex items-center gap-2 text-xs leading-5 text-app-subtle dark:text-brand-muted md:border-t md:border-app-border md:pt-4 md:dark:border-brand-border">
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
