// Aplica automáticamente los filtros de selección y conserva el envío explícito para las búsquedas de
// texto. Usa una navegación de Next.js con parámetros en la URL.

"use client";

import Form from "next/form";
import type { FormEvent, ReactNode } from "react";

interface Props {
  action: string;
  className: string;
  children: ReactNode;
}

export function FilterForm({ action, className, children }: Props) {
  // Usa el envío normal del formulario para conservar sus campos ocultos y los filtros que se hayan
  // combinado.
  function applySelection(event: FormEvent<HTMLFormElement>) {
    const { target, currentTarget } = event;

    // Los desplegables y las casillas se aplican al cambiar. El texto se envía al buscar.
    if (
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLInputElement && target.type === "checkbox")
    ) {
      currentTarget.requestSubmit();
    }
  }

  return (
    <Form action={action} className={className} scroll={false} onChange={applySelection}>
      {children}
    </Form>
  );
}
