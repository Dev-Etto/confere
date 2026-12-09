# Contributing to confere

Thanks for your interest in contributing! This guide explains how to run the project, how branches and commits are organized, and how to open a pull request.

By taking part you agree to follow the [code of conduct](CODE_OF_CONDUCT.md). To report a security problem, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.12 or newer. The repository has an `.nvmrc`, so with [nvm](https://github.com/nvm-sh/nvm) you can run:

  ```bash
  nvm use
  ```

- npm (comes with Node.js).

## Running the project

```bash
git clone https://github.com/Dev-Etto/confere.git
cd confere
npm ci
```

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `npm run lint`       | Runs ESLint and checks that every public export is documented       |
| `npm run docs`       | Builds the API documentation site with TypeDoc into `site/`         |
| `npm run docs:demo`  | Regenerates the terminal GIFs of the README from real runs (needs Chrome and ffmpeg) |
| `npm run typecheck`  | Type-checks the code and the examples with `tsc`                    |
| `npm test`           | Runs the Jest test suite with coverage                              |
| `npm run build`      | Compiles the library to `dist/` (ESM with type declarations)        |
| `npm run test:smoke` | Packs the library and imports it from an ESM and a CommonJS project |
| `npm run api:check`  | Fails if the public API differs from the reports in `api/`          |
| `npm run api:update` | Builds and rewrites the API reports in `api/`                       |
| `npm run bench`      | Builds and times the pipeline with 10k, 100k and 1M transactions    |
| `npm run examples`   | Builds the library and runs every example in `examples/`            |

CI runs these commands on Node 22 and 24 for every push and pull request. Run them locally before opening a PR (`test:smoke` needs `build` first).

## Architecture

A reconciliation is a pipeline, run by `Reconciler.run` (`src/reconciler/`):

```
validate → canonical order → dedupe → rules, in order → classify → summary
```

1. **Validate** (`src/validation`): every transaction has an integer amount in minor units, an ISO 4217 currency, a real `YYYY-MM-DD` date, and an id unique within its source. Errors are `ConfereError`s with stable codes.
2. **Canonical order** (`src/reconciler/order.ts`): each side is sorted by date, source and id, so the report never depends on the input order.
3. **Dedupe** (`src/dedupe`): copies within a source become `duplicate` breaks; the first occurrence goes on.
4. **Rules** (`src/rules`): each rule receives what the previous ones left, places some transactions in matches or breaks, records rejections (why a candidate was discarded, for `explain()`), and passes the rest on.
5. **Classify**: what no rule placed becomes `missing_external`, `missing_internal` or, within a settlement term, `pending_settlement`.
6. **Summary**: counts and unexplained amounts per currency.

The `Report` is a plain, JSON-safe object. `explain()` (`src/explain`) and the outputs (`src/output`) only read it. Entry points other than the core (`confere/br`, `confere/csv`, `confere/ofx`, `confere/cli`, `confere/testing`) build on the core and never the other way around. Regional presets are described in [docs/regional-preset.md](docs/regional-preset.md).

## Writing a rule

A rule extends `Rule` (`src/rules/rule.ts`), or is any object with a `name` and a `match(left, right)` method, which returns `{ matches, breaks, rejections, left, right }`. Look at `ReferenceRule` (by key), `AmountDateRule` (by key within a date window, through the shared engine in `src/rules/window/`) and `PayoutRule` (N:1) before writing a new one.

- **Contract:** every transaction a rule receives ends up in exactly one of `matches`, `breaks`, `left` or `right`. The `Reconciler` checks it after every rule and throws `CONFERE_RULE_CONTRACT` otherwise. Build the result with `RuleOutcome` (`src/rules/outcome.ts`, public for custom rules too): `match`, `diverge` and `reject` record the decisions, and `result(left, right)` passes on what was not placed, in input order, on its own side.
- **Never guess:** when more than one candidate fits, report an `ambiguous` break with all of them.
- **Deterministic and linear:** index one side in a `Map` and look up the other; no loop inside a loop. Every rule has a performance test with 100 thousand transactions.
- **Explainable:** every match has a `reason`, and every transaction a rule considered but did not place gets a rejection, with the closest `candidate` when there is a near miss.
- **Validated options:** the constructor throws a `TypeError` with a message from the rule's `reasons.ts` for an invalid option, and options are read-only getters.
- Rule names are part of the audit trail and are never translated.

## Tests

- Tests sit next to the code (`*.test.ts`) and use only the public API: `confere`, `confere/br`... and the builders and matchers of `confere/testing`.
- Coverage is kept at 100% of statements, functions and lines, and as close to 100% of branches as the code allows. A branch that no input can reach is a sign the code can be simpler.
- Behavior that must hold for any input goes into the property tests (`src/reconciler/properties.test.ts`); whole scenarios go into golden files (below).
- Errors are tested by code (`error.code`), and the messages of every language by `src/i18n/i18n.test.ts`.
- Performance tests set a time budget (`TIME_BUDGET_MS`) generous enough for a slow CI machine.

## Code style

- Zero runtime dependencies.
- Early returns; no `if` inside an `if` and no loop inside a loop: extract a function instead.
- No magic numbers or strings: named constants, and named groups in regular expressions.
- No `//` comments. Public exports have full TSDoc; internal code has a one-line comment only when the reason is not obvious.
- Messages in catalogs (see below), never inline.

## Imports

`src/` is split into modules (`br`, `calendars`, `csv`, `dates`, `dedupe`, `encoding`, `errors`, `explain`, `i18n`, `model`, `money`, `ofx`, `output`, `reconciler`, `records`, `rules`, `testing`, `validation`), each with an `index.ts` barrel.

- **Between modules**, use the alias: `import { ConfereError } from "#errors";`
- **Inside a module**, use a relative path: `import { Rule } from "../rule.js";`. Going through the module's own alias would import its barrel in a cycle.
- **In tests**, import the public API from the package name: `import { ReferenceRule } from "confere";`. Build transactions with the builders of `confere/testing` (`txn`, `ledger`, `statement`); its matchers (`toHaveNoBreaks`, `toHaveBreak`, `toHaveMatched`) are registered for every test in `src/jest.setup.ts`. See [docs/testing.md](docs/testing.md).
- **Entry points** other than the core are separate: `src/br/` is published as `confere/br` and `src/csv/` as `confere/csv`, `src/ofx/` as `confere/ofx`, `src/cli/` as `confere/cli` (plus the `confere` command), `src/testing/` as `confere/testing`, and tests import them as `import { presets } from "confere/br";`.

### Documentation

Every public export has TSDoc: a description, `@param`, `@returns`, `@throws` when it throws, and an `@example` for functions and methods. `npm run lint` runs TypeDoc's validation, which fails on an undocumented export or a broken `{@link}`. Internal code keeps a one-line comment only when the reason is not obvious. The site is published to GitHub Pages on every release, with the guides in `docs/` as pages.

### Public API

`api/*.api.md` are [API Extractor](https://api-extractor.com/) reports: the public signatures of each entry point (`confere`, `confere/br`, `confere/csv`, `confere/ofx`, `confere/cli`, `confere/testing`). CI runs `npm run api:check`, which fails when the built types differ from the reports. When a change to the API is intended, run `npm run api:update` and commit the reports: the diff in the pull request shows exactly what changed for users. From v1.0, a breaking change in these reports needs a major version.

### Messages

User-facing texts live in each module's `hints.ts`, `reasons.ts` or `texts.ts` (English), with the Brazilian Portuguese translation next to it (`hints.pt-br.ts`). Never write a message inline: add it to both files. See [docs/locales.md](docs/locales.md).

### Build and entry points

The library is published as ES modules in `dist/`, with type declarations and no source maps, so the package stays small. CommonJS projects load it with `require()`, which Node.js supports for ES modules from 22.12 (the minimum version in `engines`). `exports` in `package.json` lists every entry point; the `#` aliases point to the same files.

A new entry point (e.g. `confere/testing`) needs an `exports` entry with its `types` and `default` files, a `paths` entry in `tsconfig.json`, a `moduleNameMapper` entry in `jest.config.js`, and a line in `scripts/smoke-test.js`.

The aliases are [Node.js subpath imports](https://nodejs.org/api/packages.html#subpath-imports) (`imports` in `package.json`), so the built code runs without any bundler. `tsconfig.json` (`paths`) and `jest.config.js` (`moduleNameMapper`) point the same aliases to `src/`. A new module needs an entry in all three.

## Examples

Each [recipe](docs/recipes/README.md) has a folder in `examples/` with an `index.ts`, its input files and assertions on the result (`node:assert`), so a change that breaks a recipe fails CI. The examples import the package by name (`confere`, `confere/br`...), which Node resolves to the build through the package's own `exports`, and run with Node's type stripping: no `enum`, no parameter properties, and `import type` for types. `examples/tsconfig.json` type-checks them against `src/`.

A new recipe needs a folder with an `index.ts`, a page in `docs/recipes/` and a line in the recipe tables of `docs/recipes/README.md` and both READMEs. `npm run examples` finds the folder by itself.

`examples/playground` is the StackBlitz project: plain JavaScript that installs `confere` from npm. `npm run examples` links it to the local build instead.

## Determinism tests

The same transactions must always give the same report, in any input order. Two kinds of tests guard this:

- **Golden files** (`test/golden/<scenario>/`): `input.json` describes the rules, options and transactions; `report.json` is the expected report. To add a scenario, create its folder with an `input.json`. After an intended change in behavior, regenerate the reports and review the diff before committing:

  ```bash
  UPDATE_GOLDEN=1 npm test
  ```

- **Property tests** (`src/reconciler/properties.test.ts`, with [fast-check](https://fast-check.dev/)): random inputs check that shuffling does not change the report, that no transaction is lost or repeated, and that matched + unexplained equals the input total per currency.

## Branches (git-flow)

| Branch           | Purpose                                                                     |
| ---------------- | --------------------------------------------------------------------------- |
| `main`           | Released code only. Every merge here is a published version.                |
| `develop`        | Integration branch and the default branch. All work is merged here.         |
| `feature/<name>` | New work. Created from `develop` and merged back into `develop` via PR.     |
| `release/vX.Y.Z` | Release preparation. Created from `develop`, merged into `main` and tagged. |

Typical flow:

```bash
git checkout develop
git pull
git checkout -b feature/reference-rule
# ...work, commit...
git push -u origin feature/reference-rule
# open a pull request targeting develop
```

`main` and `develop` are protected: changes must go through a pull request with a green CI.

## Commit messages

This project follows [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>: <short description in imperative mood>
```

| Type       | Use it for                              |
| ---------- | --------------------------------------- |
| `feat`     | A new feature                           |
| `fix`      | A bug fix                               |
| `docs`     | Documentation only                      |
| `test`     | Adding or updating tests                |
| `refactor` | Code change that neither fixes nor adds |
| `ci`       | CI configuration and workflows          |
| `chore`    | Tooling, dependencies, maintenance      |

Examples:

```
feat: add ReferenceRule for matching by reference
fix: keep amount comparison in minor units
docs: document the Report shape
test: add golden files for the Reconciler
```

## Pull requests

- One pull request per issue. Link it in the description with `Closes #N`.
- Target the `develop` branch.
- Use a Conventional Commits title (e.g. `feat: add AmountDateRule`).
- Fill in the pull request template checklist.
- Add or update tests for any behavior change.
- Add a changeset (`npm run changeset`) when the change reaches users. See [RELEASING.md](RELEASING.md).
- CI must be green before merging.

## Where to start

Issues labeled [`good first issue`](https://github.com/Dev-Etto/confere/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are small and self-contained, with pointers to the code to read. A new bank layout for CNAB, a holiday calendar or a translation are good first contributions too: see [docs/cnab.md](docs/cnab.md#how-to-add-a-bank), [docs/regional-preset.md](docs/regional-preset.md) and [docs/locales.md](docs/locales.md#adding-a-language).

## Reporting bugs and suggesting features

Use the [issue templates](https://github.com/Dev-Etto/confere/issues/new/choose): **Bug report** or **Feature request**. Please search existing issues first to avoid duplicates.
