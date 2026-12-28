// Recoge las credenciales de acceso, permite mostrar la contraseña y presenta los errores de
// autenticación en el formulario.

"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { errorClass, inputClass, primaryClass } from "@/components/workspace/ui";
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
          autoComplete="email"
          required
          maxLength={254}
          className={inputClass}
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
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={visible}
            className="absolute inset-y-1 right-1 flex w-9 items-center justify-center rounded-sm text-app-subtle hover:bg-app-muted hover:text-app-foreground"
          >
            {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {state.error && (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`${primaryClass} h-11 w-full`}
      >
        {pending ? <><LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> Iniciando sesión…</> : <>Entrar <ArrowRight size={16} aria-hidden="true" /></>}
      </button>
    </form>
  );
}
