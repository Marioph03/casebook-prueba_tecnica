// Permite seleccionar el tema claro u oscuro. El proveedor de temas conserva la elección en el
// navegador y la aplica a toda la aplicación.

"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

// La lectura inicial de la preferencia sucede en el navegador. El estado de hidratación evita que el
// servidor marque una elección que todavía no conoce.
const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const themes = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
] as const;

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  return (
    <div role="group" aria-label="Tema de la aplicación" className="grid gap-3 sm:grid-cols-2">
      {themes.map(({ value, label, icon: Icon }) => {
        const selected = ready && theme === value;

        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            disabled={!ready}
            onClick={() => setTheme(value)}
            className={`flex min-h-12 items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-control ${
              selected
                ? "border-app-accent bg-app-selected text-app-accent"
                : "border-app-input text-app-foreground hover:bg-app-muted"
            }`}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
