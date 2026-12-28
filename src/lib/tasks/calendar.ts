// Calcula meses y días para representar el calendario. Mantiene separadas las operaciones de fecha y
// los nombres que se muestran en la agenda.

import { getMadridToday } from "./model";

export interface CalendarDay {
  date: string;
  day: number;
  currentMonth: boolean;
}

export const weekDays = [
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
  "Dom",
];

export function getCurrentMonth(now = new Date()): string {
  return getMadridToday(now).slice(0, 7);
}

export function isValidMonth(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^(20\d{2})-(0[1-9]|1[0-2])$/.test(value)
  );
}

// Desplaza el mes respetando los cambios de año que se producen en enero y diciembre.
export function shiftMonth(
  month: string,
  amount: number
): string {
  const [year, monthNumber] =
    month.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, monthNumber - 1 + amount, 1)
  );

  return date.toISOString().slice(0, 7);
}

export function getMonthLabel(
  month: string
): string {
  const date = new Date(`${month}-01T12:00:00Z`);

  const label = new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Compone las semanas que debe mostrar la cuadrícula, incluidos los días de los meses contiguos que
// completan la vista.
export function getCalendarDays(
  month: string
): CalendarDay[] {
  const [year, monthNumber] =
    month.split("-").map(Number);

  const firstDay = new Date(
    Date.UTC(year, monthNumber - 1, 1)
  );

  const offset =
    (firstDay.getUTCDay() + 6) % 7;

  const daysInMonth = new Date(
    Date.UTC(year, monthNumber, 0)
  ).getUTCDate();

  const totalCells =
    Math.ceil((offset + daysInMonth) / 7) * 7;

  return Array.from(
    { length: totalCells },
    (_, index) => {
      const date = new Date(
        Date.UTC(
          year,
          monthNumber - 1,
          index - offset + 1
        )
      );

      const isoDate =
        date.toISOString().slice(0, 10);

      return {
        date: isoDate,
        day: date.getUTCDate(),
        currentMonth: isoDate.startsWith(month),
      };
    }
  );
}

export function formatCalendarDay(
  value: string
): string {
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}
