# Contributing to confere

Thanks for your interest in contributing! This guide explains how to run the project, how branches and commits are organized, and how to open a pull request.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer. The repository has an `.nvmrc`, so with [nvm](https://github.com/nvm-sh/nvm) you can run:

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
| `npm run typecheck`  | Type-checks the code and the examples with `tsc`                    |
| `npm test`           | Runs the Jest test suite with coverage                              |
| `npm run build`      | Compiles the library to `dist/esm` (ESM) and `dist/cjs` (CommonJS)  |
| `npm run test:smoke` | Packs the library and imports it from an ESM and a CommonJS project |
| `npm run api:check`  | Fails if the public API differs from the reports in `api/`          |
| `npm run api:update` | Builds and rewrites the API reports in `api/`                       |
| `npm run bench`      | Builds and times the pipeline with 10k, 100k and 1M transactions    |
| `npm run examples`   | Builds the library and runs every example in `examples/`            |

CI runs these commands on Node 22 and 24 for every push and pull request. Run them locally before opening a PR (`test:smoke` needs `build` first).

## Imports

`src/` is split into modules (`br`, `calendars`, `csv`, `dates`, `dedupe`, `errors`, `explain`, `i18n`, `model`, `money`, `ofx`, `output`, `reconciler`, `records`, `rules`, `testing`, `validation`), each with an `index.ts` barrel.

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

The library is published as ESM (`dist/esm`) and CommonJS (`dist/cjs`), each with its own types. `exports` in `package.json` picks the right one for `import` and `require`. The `#` aliases point to the ESM build; `scripts/write-cjs-package.js` writes `dist/cjs/package.json`, which marks the CommonJS build and maps the same aliases to its files.

A new entry point (e.g. `confere/testing`) needs an `exports` entry with both `import` and `require`, a `paths` entry in `tsconfig.json`, a `moduleNameMapper` entry in `jest.config.js`, and a line in `scripts/smoke-test.js`.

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

## Reporting bugs and suggesting features

Use the [issue templates](https://github.com/Dev-Etto/confere/issues/new/choose): **Bug report** or **Feature request**. Please search existing issues first to avoid duplicates.
