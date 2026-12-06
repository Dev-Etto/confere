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

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm run lint`      | Runs ESLint                                  |
| `npm run typecheck` | Type-checks the code with `tsc --noEmit`     |
| `npm test`          | Runs the Jest test suite with coverage       |
| `npm run build`     | Compiles the library to `dist/`              |

CI runs these four commands on Node 22 and 24 for every push and pull request. Run them locally before opening a PR.

## Branches (git-flow)

| Branch           | Purpose                                                                 |
| ---------------- | ----------------------------------------------------------------------- |
| `main`           | Released code only. Every merge here is a published version.            |
| `develop`        | Integration branch and the default branch. All work is merged here.    |
| `feature/<name>` | New work. Created from `develop` and merged back into `develop` via PR. |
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

| Type       | Use it for                                  |
| ---------- | ------------------------------------------- |
| `feat`     | A new feature                               |
| `fix`      | A bug fix                                   |
| `docs`     | Documentation only                          |
| `test`     | Adding or updating tests                    |
| `refactor` | Code change that neither fixes nor adds     |
| `ci`       | CI configuration and workflows              |
| `chore`    | Tooling, dependencies, maintenance          |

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
- CI must be green before merging.

## Reporting bugs and suggesting features

Use the [issue templates](https://github.com/Dev-Etto/confere/issues/new/choose): **Bug report** or **Feature request**. Please search existing issues first to avoid duplicates.
