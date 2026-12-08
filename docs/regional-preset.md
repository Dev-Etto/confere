# Creating a regional preset

The core of confere knows nothing about any country: currencies, calendars and reference formats are pluggable. A **regional preset** packs what one country needs into an entry point, the way `confere/br` does for Brazil. This guide walks through building one, with `confere/br` as the model and a fictional `confere/mx` (Mexico, SPEI transfers) as the example.

A preset has up to six parts. Only the first three are needed to be useful:

| Part                 | In `confere/br`                                  | What it gives users                                          |
| -------------------- | ------------------------------------------------ | ------------------------------------------------------------ |
| Business calendar    | `calendars.br()` (`src/calendars/br.ts`)         | D+N settlement on the days banks actually move money         |
| Reference rules      | `PixRule`, `BoletoRule` (`src/br/rules.ts`)      | Matching by the payment system's id, normalized              |
| Presets              | `presets.pix()`, `presets.boleto()`              | One line to a `Reconciler` with the right rules and term     |
| Money defaults       | `toMinor`, `formatMoney` in BRL and `pt-BR`      | Amounts written the local way, with no locale to pass        |
| File formats         | `parseCnab`, `fromCnab`                          | The country's bank files read straight into transactions     |
| Messages             | `*.pt-br.ts` next to each message file           | Errors and reasons in the local language                     |

## 1. Folder and entry point

Mirror `src/br/`:

```
src/mx/
  index.ts        exports, with an @module comment
  rules.ts        SpeiRule
  normalize.ts    normalizeClaveDeRastreo
  presets.ts      presets.spei()
  money.ts        toMinor / formatMoney with MXN and es-MX
  mx.test.ts
```

Wire the entry point as described in [CONTRIBUTING.md](../CONTRIBUTING.md#build-and-entry-points):

- an `exports` entry `"./mx"` with `import` and `require` in `package.json`;
- `paths` in `tsconfig.json` and `moduleNameMapper` in `jest.config.js` (`^confere/mx$`);
- a line in `scripts/smoke-test.js`, so the packed package is checked from ESM, CommonJS and TypeScript;
- the entry in `typedoc.json` (`entryPoints`) and in `scripts/api-report.js`, then `npm run api:update`.

Inside the preset, import the core through the aliases (`#rules`, `#calendars`, `#money`...), never through relative paths into other modules.

## 2. Business calendar

Settlement terms count **business days of whoever settles the money**. Build the calendar with `CustomCalendar` and cite the law or the central bank's calendar for every holiday, as `src/calendars/br.ts` does:

```ts
import { CustomCalendar } from "./custom-calendar.js";
import type { Holiday, MovableHoliday } from "./holiday.js";

const FIXED_HOLIDAYS: readonly Holiday[] = [
  { month: 1, day: 1 },
  { month: 5, day: 1 },
  { month: 9, day: 16 },
  { month: 12, day: 25 },
];

const MARCH = 3;
const THIRD_MONDAY = 3;

/** Natalicio de Benito Juárez: the third Monday of March. */
const benitoJuarez: MovableHoliday = (year) => nthWeekday(year, MARCH, Weekday.Monday, THIRD_MONDAY);

export function mx(): CustomCalendar {
  return new CustomCalendar({ holidays: [...FIXED_HOLIDAYS, benitoJuarez] });
}
```

- Fixed holidays are `{ month, day }`; holidays that move are functions of the year (`nthWeekday` above is a small helper you write with `dayOfWeek` from `#dates`) (see `easter.ts` and the movable holidays in `br.ts`).
- Holidays that started in a given year check the year, like Black Consciousness Day from 2024 in `br.ts`.
- Add the calendar to the `calendars` object, so users write `calendars.mx()`, and document it in [calendars.md](calendars.md).
- Test every holiday of at least two years against the official calendar, and a D+N that crosses a holiday and a weekend.

## 3. Reference rules

Each payment system has an id that both sides share, printed differently by each bank. A preset rule is a `ReferenceRule` with a name and a normalizer:

```ts
import { ReferenceRule } from "#rules";
import { normalizeClaveDeRastreo } from "./normalize.js";

/** Matches SPEI transfers by "clave de rastreo". A {@link ReferenceRule} named `"spei"`. */
export class SpeiRule extends ReferenceRule {
  /** `"spei"`, recorded in matches, breaks and rejections. */
  override readonly name: string = "spei";

  /** Compares keys with {@link normalizeClaveDeRastreo}. */
  constructor() {
    super({ normalize: normalizeClaveDeRastreo });
  }
}
```

The normalizer is a pure function of the reference (trim, case, separators, padding): see `normalizePixId` and `normalizeNossoNumero`. The rule name goes into every match, break and rejection, so users can tell which rule decided, and it is never translated.

When the payment system needs more than a shared id, write a rule of your own: see [Writing your own rule](recipes/custom-rule.md) and the rule contract in CONTRIBUTING.

## 4. Presets

A preset is a function that returns `ReconcilerOptions`, so users can spread it and add rules or options:

```ts
import { calendars } from "#calendars";
import { AmountDateRule, FeeRule } from "#rules";
import type { ReconcilerOptions } from "#reconciler";

const SPEI_SETTLEMENT_DAYS = 0;

function spei(options: PresetOptions = {}): ReconcilerOptions {
  const { fee, toleranceDays = 0 } = options;
  const byAmount = fee === undefined ? [] : [new FeeRule({ ...fee, toleranceDays })];

  return {
    rules: [new SpeiRule(), new AmountDateRule({ toleranceDays }), ...byAmount],
    settlement: { calendar: options.calendar ?? calendars.mx(), days: options.settlementDays ?? SPEI_SETTLEMENT_DAYS },
  };
}

export const presets = Object.freeze({
  /** SPEI: by "clave de rastreo", then by amount and date; D+0. */
  spei,
});
```

- Order the rules from the strongest evidence to the weakest: the id first, amount and date last.
- Ship **no provider's fees**: take them as an option (`fee`), since they change by contract.
- Default the settlement term to what the payment system guarantees, and let users change it.

## 5. Money defaults

Wrap `toMinor` and `formatMoney` with the country's currency and locale, as `src/br/money.ts` does, so `toMinor("$1,234.56")` reads the local way. The currency must be in the ISO 4217 decimals table of `src/money/decimals.ts`.

## 6. File formats

When the country's banks use a format of their own (CNAB in Brazil), add a parser to the preset, following `src/br/cnab/`, `src/csv/` and `src/ofx/`:

- no dependencies; bytes decoded with `TextDecoder` in the format's usual encoding;
- `parseX` returns plain records, and `fromX` turns them into `Txn`s through `fromRecords`;
- every error is a `ConfereError` with a code of its own (add it to `ErrorCode` and a section to [errors.md](errors.md)) and the line of the file;
- anonymized fixtures in `test/fixtures/<format>/`.

## 7. Messages

Every message lives in a `hints.ts`, `reasons.ts` or `texts.ts` file, never inline, with its translation next to it. If the country's language is not in `Locale` yet, see [Adding a language](locales.md#adding-a-language).

## 8. Tests and documentation

- Tests import the public API (`import { presets } from "confere/mx"`) and build transactions with `confere/testing`.
- An end-to-end test runs a `Reconciler` with the preset on a realistic ledger and statement, as `src/br/end-to-end.test.ts` does.
- Coverage stays at 100%, and every public export has TSDoc with an example (`npm run lint` checks it).
- A guide in `docs/`, a recipe with a runnable example in `examples/` (see [Recipes](recipes/README.md)), and a changeset.

## Checklist

- [ ] Entry point wired: `exports`, `paths`, Jest, smoke test, TypeDoc, API report.
- [ ] Calendar with sources for every holiday, tested against the official calendar.
- [ ] Rules named after the payment system, with pure normalizers.
- [ ] Presets returning `ReconcilerOptions`, with fees as options and a documented default term.
- [ ] Money defaults for the currency and locale.
- [ ] Messages in catalogs, translated.
- [ ] End-to-end test, docs, recipe and changeset.
