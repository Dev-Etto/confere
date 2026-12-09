import type { Messages } from "./texts.js";

export const ES: Messages = {
  usage: `Uso:
  confere <interno> <externo> [opciones]   concilia dos archivos (.csv, .ofx o .json)
  confere init [--force]                   crea un confere.config.ts comentado

Opciones:
  --preset <pix|boleto>    reglas listas para Brasil
  --tolerance <días>       cuántos días pueden diferir las fechas (predeterminado 0)
  --format <table|csv|md|json>
                           formato de salida (predeterminado table)
  --currency <código>      moneda de los archivos sin columna de moneda, p. ej., BRL
  --locale <locale>        cómo se escriben los montos en los archivos y en la salida, p. ej., pt-BR
  --lang <en|pt-BR|es>     idioma de los mensajes (predeterminado: el de --locale)
  --as-of <AAAA-MM-DD>     último día que cubre el archivo externo (predeterminado: su fecha más reciente)
  --config <ruta>          archivo de configuración (predeterminado: confere.config.ts, .mjs o .js)
  -h, --help               muestra esta ayuda
  -v, --version            muestra la versión

Códigos de salida: 0 sin discrepancias, 1 con discrepancias, 2 error.
Las transacciones que siguen dentro de su plazo de liquidación aún no son discrepancias.`,
  error: (message) => `confere: ${message}`,
  seeHelp: "Ejecuta confere --help para ver las opciones.",
  wrongArguments: "se esperaban dos archivos: confere <interno> <externo>",
  unsupportedFile: (path) => `no se puede leer "${path}": usa un archivo .csv, .ofx o .json.`,
  invalidFormat: (format) => `--format debe ser table, csv, md o json, se recibió "${format}".`,
  invalidPreset: (preset) => `--preset debe ser pix o boleto, se recibió "${preset}".`,
  invalidTolerance: (tolerance) => `--tolerance debe ser un número entero de días, se recibió "${tolerance}".`,
  notAnArray: (path) => `"${path}" debe contener un arreglo JSON de transacciones.`,
  missingColumn: (field, names) =>
    `el CSV no tiene columna de ${field}. Usa uno de estos nombres: ${names.join(", ")}, o define columns.${field} en confere.config.ts.`,
  configuredColumnMissing: (field, column) => `columns.${field} es "${column}", pero el CSV no tiene esa columna.`,
  missingCurrency: "el CSV no tiene columna de moneda. Pasa --currency BRL, o define currency en confere.config.ts.",
  slashDateWithoutLocale: (date) =>
    `la fecha "${date}" necesita un locale para distinguir el día del mes. Pasa --locale pt-BR o --locale en-US.`,
  configNotLoaded: (path, reason) =>
    `no se pudo cargar "${path}": ${reason}\n` +
    "Una configuración .ts necesita Node.js 22.18 o más reciente; en versiones anteriores, renómbrala a .mjs.",
  inFile: (file, message) => `${file}: ${message}`,
  unknownOption: (option) => `opción desconocida ${option}.`,
  missingValue: (option) => `${option} necesita un valor, p. ej., ${option} 2.`,
  notMinorAmount: (amount) =>
    `el monto ${JSON.stringify(amount)} no es un entero en unidades menores. Quita units: "minor" si el archivo escribe montos como 1234.56.`,
  configExists: (path) => `"${path}" ya existe. Usa --force para sobrescribirlo.`,
  configWritten: (path) => `Se creó ${path}. Edítalo y luego ejecuta: npx confere <interno> <externo>`,
};
