import { quote } from "#validation";
import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  invalidDate: (where, value) => `${where}: ${quote(value)} não é uma data válida no formato AAAA-MM-DD.`,
  invalidRecurring: (value) =>
    `CustomCalendar: ${JSON.stringify(value)} não é um feriado recorrente válido; use { month: 1-12, day: 1-31 } para um dia que exista.`,
  invalidHoliday: (value) =>
    `CustomCalendar: ${quote(value)} não é um feriado; use "AAAA-MM-DD", { month, day } ou uma função do ano.`,
  invalidWeekend: 'CustomCalendar: "weekend" deve listar dias da semana de 0 (domingo) a 6 (sábado), e não todos os sete.',
  invalidCarnival: (value) => `calendars.br: "carnival" deve ser um boolean, recebeu ${typeof value}.`,
  pastLastDate: (date, days) => `addBusinessDays: não há dia útil ${days} depois de ${date}; as datas terminam em 9999-12-31.`,
  invalidDays: (days) => `addBusinessDays: "days" deve ser um inteiro não negativo, recebeu ${quote(days)}.`,
};
