// Recoge las credenciales de acceso, permite mostrar la contraseña y presenta los errores de
// autenticación en el formulario.

"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { login, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

// Este componente conserva el resultado del último intento y el estado del botón mientras se comprueban las credenciales.
export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  // Mostrar la contraseña solo cambia cómo se ve en pantalla. El formulario envía el mismo valor.
  const [visible, setVisible] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-medium text-app-foreground">
          Correo electrónico
        </label>
        <input
          id="email"
          type="email"
          name="email"
          placeholder="tu@despacho.es"
          autoComplete="email"
          required
          maxLength={254}
          className="h-12 w-full rounded-lg border border-app-input bg-app-surface px-3 text-sm text-app-foreground outline-none transition focus:border-app-control focus:ring-2 focus:ring-app-control/20"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-medium text-app-foreground">
          Contraseña
        </label>
        <div className="relative">
          <input
            id="password"
            type={visible ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            required
            className="h-12 w-full rounded-lg border border-app-input bg-app-surface px-3 pr-12 text-sm text-app-foreground outline-none transition focus:border-app-control focus:ring-2 focus:ring-app-control/20"
          />
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-app-subtle hover:text-app-foreground focus-visible:outline-2 focus-visible:outline-app-control"
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-surface px-3 py-2 text-sm text-danger-foreground">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 font-medium text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-control disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? <><LoaderCircle size={18} className="animate-spin" /> Iniciando sesión…</> : <>Entrar <ArrowRight size={17} /></>}
      </button>
    </form>
  );
}
