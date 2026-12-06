# Releases

TC Home has two tracks, so that development can keep moving while what visitors get stays predictable.

| | Development | Stable |
| --- | --- | --- |
| Branch | `develop` | `main` |
| Dependencies | Newest `@tik-choco/mistlib-web` and `@tik-choco/mistlib` are tried every day (`canary-deps.yml`) | Exactly what `package-lock.json` pins |
| Published | Never | Yes (`deploy.yml`, GitHub Pages) |

## What a stable release does

Every push to `main` (or a manual run) runs `deploy.yml`:

1. `npm ci` installs the locked versions. Nothing newer is installed.
2. `npm test` runs. It covers the start page rendering, opening each app from the page, adding apps from the recommendations, and the sync and storage logic. It needs no browser and no network.
3. `npm run build` type-checks and bundles, then writes `dist/version.json`.
4. Only if all of that passes is the build uploaded and published. If any step fails, nothing is published and the version that is live stays live.

`dist/version.json` records the commit and the versions that were actually installed, for example:

```json
{
  "commit": "<full commit SHA>",
  "mistlib": "<installed @tik-choco/mistlib version>",
  "mistlibWeb": "<installed @tik-choco/mistlib-web version>",
  "node": "<node version>"
}
```

The published copy is at `https://tik-choco.github.io/tc-home/version.json`; compare it with the commit you expect to be live.

Peer discovery keeps using `nostr_auto` signaling. A test guards it.

## Going back to the previous stable version

Because a release is built only from its commit and its lockfile, building the same commit again gives the same dependencies.

1. Find the last good commit (or tag) on `main`. `version.json` on the live site shows which one is live now.
2. Open **Actions → Deploy to GitHub Pages → Run workflow**.
3. Enter that tag or commit in **ref** and run it. Leave **ref** empty to publish the branch the run was started on.
4. The run rebuilds from that ref's lockfile, runs the same tests, and publishes. Check `version.json` afterwards: `commit` should be the one you entered.

If you want the fix to stay, revert the bad change on `main` as well; otherwise the next push to `main` publishes it again.

## Trying newer mistlib versions

`canary-deps.yml` runs every day and on demand. It checks out `develop`, installs the newest `@tik-choco/mistlib-web` together with the engine version it asks for (without changing `package.json` or `package-lock.json`), then runs the type-check, the build and the tests. It never publishes.

- If it fails, nothing changes. Stable releases keep using the locked versions. Look at the run to see whether the app or the library needs fixing.
- If it passes, open a change to `develop` that raises the two versions in `package.json` and updates `package-lock.json` (`npm install @tik-choco/mistlib-web@<version> @tik-choco/mistlib@<version>`), and run `npm test` and `npm run build` locally.
- When `develop` is merged into `main`, the stable release workflow tests and publishes it with the new locked versions.
