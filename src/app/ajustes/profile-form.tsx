// Presenta tres formularios independientes para el nombre, el correo y la contraseña. Cada uno tiene su
// propio estado de guardado y su propio mensaje de resultado.

"use client";

import { useActionState } from "react";
import { inputClass, primaryClass, secondaryClass } from "@/components/workspace/ui";
import { changePassword, requestEmailChange, saveProfileName, type SettingsResult } from "./actions";

// Los errores se anuncian como alertas y las confirmaciones como mensajes de estado.
function Feedback({ result }: { result: SettingsResult }) {
  if (!result) return null;

  return (
    <p
      role={result.success ? "status" : "alert"}
      className={`rounded-lg px-3 py-2 text-sm ${
        result.success
          ? "bg-success-surface text-success-foreground"
          : "bg-danger-surface text-danger-foreground"
      }`}
    >
      {result.message}
    </p>
  );
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [nameResult, nameAction, savingName] = useActionState(saveProfileName, null);
  const [emailResult, emailAction, savingEmail] = useActionState(requestEmailChange, null);
  // El cambio de contraseña guarda su propio resultado para no mezclar sus mensajes con los del nombre
  // o del correo.
  const [passwordResult, passwordAction, savingPassword] = useActionState(changePassword, null);

  return (
    <div className="space-y-6">
      <form action={nameAction} className="space-y-3">
        <label htmlFor="profile-name" className="block text-sm font-medium">
          Nombre visible
        </label>
        <input
          id="profile-name"
          name="name"
          autoComplete="name"
          defaultValue={name}
          maxLength={100}
          required
          className={inputClass}
        />
        <Feedback result={nameResult} />
        <button type="submit" className={primaryClass} disabled={savingName}>
          {savingName ? "Guardando…" : "Guardar nombre"}
        </button>
      </form>

      <form action={emailAction} className="space-y-3 border-t border-app-border pt-6">
        <p className="text-sm text-app-subtle">
          Correo actual <span className="break-all font-medium text-app-foreground">{email || "Sin correo"}</span>
        </p>
        <label htmlFor="profile-email" className="block text-sm font-medium">
          Nuevo correo electrónico
        </label>
        <input
          id="profile-email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          className={inputClass}
        />
        <Feedback result={emailResult} />
        <button type="submit" className={secondaryClass} disabled={savingEmail}>
          {savingEmail ? "Solicitando cambio…" : "Cambiar correo"}
        </button>
      </form>

      <form action={passwordAction} className="space-y-3 border-t border-app-border pt-6">
        <h3 className="font-semibold">Cambiar contraseña</h3>
        <label htmlFor="current-password" className="block text-sm font-medium">
          Contraseña actual
        </label>
        <input
          id="current-password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
        <label htmlFor="new-password" className="block text-sm font-medium">
          Nueva contraseña
        </label>
        <input
          id="new-password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={inputClass}
        />
        <label htmlFor="confirm-password" className="block text-sm font-medium">
          Confirmar nueva contraseña
        </label>
        <input
          id="confirm-password"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={inputClass}
        />
        <Feedback result={passwordResult} />
        <button type="submit" className={secondaryClass} disabled={savingPassword}>
          {savingPassword ? "Actualizando…" : "Actualizar contraseña"}
        </button>
      </form>
    </div>
  );
}
