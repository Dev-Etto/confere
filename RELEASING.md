# Releasing

confere is versioned with [Changesets](https://github.com/changesets/changesets) and published to npm by the `Release` workflow when a `v*` tag is pushed. Versions follow [Semantic Versioning](https://semver.org/): from v1.0, a breaking change in the reports in `api/` needs a major version.

## In every pull request

A pull request that changes the published package adds a changeset:

```bash
npm run changeset
```

Pick the bump (patch, minor or major) and write one or two lines for the changelog, from the user's point of view. Commit the file it creates in `.changeset/`. Changes that do not reach users (tests, CI, internal refactors) need none.

## Cutting a release

1. Create the release branch from `develop`:

   ```bash
   git checkout develop && git pull
   git checkout -b release/v1.0.0
   ```

2. Apply the changesets: this bumps `package.json`, writes `CHANGELOG.md`, updates `VERSION` in `src/index.ts` and the lockfile.

   ```bash
   npm run release:version
   ```

3. Open a pull request from `release/v1.0.0` to `main`. When CI is green, merge it, then merge `main` back into `develop`.

4. Tag the merge commit on `main` and push the tag:

   ```bash
   git checkout main && git pull
   git tag v1.0.0
   git push origin v1.0.0
   ```

The `Release` workflow checks that the tag is the version in `package.json`, runs every check, publishes to npm with [provenance](https://docs.npmjs.com/generating-provenance-statements), creates the GitHub release with the changelog section as notes, and publishes the documentation site to GitHub Pages.

## Pre-releases (`next`)

Before a major version, publish a pre-release to the `next` dist-tag and try it in a real project:

```bash
npx changeset pre enter next
npm run release:version        # e.g. 1.0.0-next.0
```

Release it as above with the tag `v1.0.0-next.0`: a version with `-` is published with `--tag next`, so `npm install confere` keeps installing the latest stable version, and `npm install confere@next` installs the pre-release. When it is good, leave pre mode and release the stable version:

```bash
npx changeset pre exit
npm run release:version        # 1.0.0
```

## One-time setup

- **npm:** releases authenticate with [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), so no npm token is stored anywhere. The package's trusted publisher is GitHub Actions, repository `Dev-Etto/confere`, workflow `release.yml`, and its publishing access requires two-factor authentication and disallows tokens. A trusted publisher can only be added to a package that already exists, so the package was created by hand with a 2FA-approved `npm publish` of a pre-release, which was unpublished after `1.0.0` came out. The workflow skips `npm publish` when the tag's version is already on npm, so a release that failed after publishing can be re-run safely.
- **GitHub Pages:** in Settings → Pages, set the source to **GitHub Actions**.
