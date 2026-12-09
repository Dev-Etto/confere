import { quote } from "#validation";
import type { Messages } from "./hints.js";

export const ES: Messages = {
  invalidDate: (where, value) => `${where}: ${quote(value)} no es una fecha válida en formato AAAA-MM-DD.`,
  invalidRecurring: (value) =>
    `CustomCalendar: ${JSON.stringify(value)} no es un feriado recurrente válido; usa { month: 1-12, day: 1-31 } para un día que exista.`,
  invalidHoliday: (value) =>
    `CustomCalendar: ${quote(value)} no es un feriado; usa "AAAA-MM-DD", { month, day } o una función del año.`,
  invalidWeekend: 'CustomCalendar: "weekend" debe listar días de la semana de 0 (domingo) a 6 (sábado), y no los siete.',
  invalidCarnival: (value) => `calendars.br: "carnival" debe ser un boolean, se recibió ${typeof value}.`,
  pastLastDate: (date, days) => `addBusinessDays: no hay día hábil ${days} después de ${date}; las fechas terminan en 9999-12-31.`,
  invalidDays: (days) => `addBusinessDays: "days" debe ser un entero no negativo, se recibió ${quote(days)}.`,
};
