# Development Guide

This guide covers how to set up your development environment, build the extension, and contribute to Enhancer.

## Prerequisites

- [Bun](https://bun.sh) - JavaScript runtime and package manager
- [Git](https://git-scm.com) - Version control

## Setup

1. Clone the repository:

```bash
git clone --recurse-submodules https://github.com/enhancer-app/enhancer.git
cd enhancer
```

2. Install dependencies:

```bash
bun install
```

## Development Mode

Run the extension in development mode with hot reload:

```bash
bun run dev
```

This will:

- Watch TypeScript files for changes
- Automatically rebuild on file changes
- Run a local Vite server for extension assets

### Loading the Extension

After building:

**Chrome/Edge/Brave:**

1. Open `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist/` directory from this project

**Firefox:**

1. Open `about:debugging`
2. Click "This Firefox"
3. Click "Load Temporary Add-on"
4. Select any file in the `dist/` directory

> **Note:** If using Chrome with `bun run dev`, you may need to allow Local Network Access.
> See [Chrome Local Network Access](images/chrome-local-network-access.png).

## Production Build

Create an optimized production build:

```bash
bun run build
```

This runs:

1. Oxlint linting and oxfmt format check
2. TypeScript type checking
3. Vite production build

The built extension will be in the `dist/` directory.

## Packaging

Create distribution archives for the extension:

```bash
bun run pack
```

This command:

1. Runs the production build
2. Creates `dist/build-{version}.zip` - The built extension ready for upload to browser stores
3. Creates `dist/source-{version}.zip` - Source code archive (excluding node_modules, .git, and other ignored
   directories)

`bun run pack:canary` builds **Enhancer Canary** instead: its own name, icons from `branding/canary/`, a separate
Firefox ID and the version `{package.json version}.{CANARY_BUILD}`.

## Releasing

Every change lands on `master` first. From there it goes to two separate release channels:

```
feature PR ──squash──> master ──> release(canary) PR ──merge──> canary   Enhancer Canary, all of master
                          └─────> release(stable) PR ──merge──> stable   Enhancer, only the ticked changes
```

The bot keeps both release PRs open and updates them after every merge. Merging one builds that channel, publishes it to
the Chrome Web Store and Firefox Add-ons, and announces it on Discord. The channels do not depend on each other: a
change can go to stable without a Canary release first, although Canary is the place to try it.

| Branch   | Channel                  | How it is released                                          |
|----------|--------------------------|-------------------------------------------------------------|
| `master` | development              | Feature PRs are merged here (squash)                        |
| `canary` | Enhancer Canary          | Merge the bot PR `release(canary): vX.Y.Z.N` (master → canary) |
| `stable` | Enhancer                 | Merge the bot PR `release(stable): vX.Y.Z` (release-stable → stable) |

- **Changesets:** every `feat`, `fix` or `perf` PR adds a changeset with `bunx changeset` (CI checks it). It
  says whether the change is `patch`, `minor` or `major` and holds one sentence for `CHANGELOG.md`. Use
  `bunx changeset --empty` when users will not notice the change. See `.changeset/README.md`.
- **Stable release:** merge the `release(stable)` PR. The PR lists every change that is not on `stable` yet, all
  ticked by default, with the level of its changeset. Untick a change to keep it out of the release:
  - leaving out only the newest changes keeps the original commits;
  - leaving out a change in the middle cherry-picks the ticked ones onto `stable`, so they get new hashes there;
  - if a ticked change depends on an unticked one, the bot explains it in the PR and keeps the PR as a draft.

  The bot then runs `changeset version` on the release branch. The highest level among the ticked changesets sets
  the version (a patch release when there are none), the used changesets are deleted, and their lines are added to
  `CHANGELOG.md`. The PR shows the new version and the changelog section. Never edit `CHANGELOG.md` by hand.
- **Hotfix:** merge the fix into `master` like any other change. In the `release(stable)` PR, untick every other
  change. The bot cherry-picks only the fix and its changeset onto `stable`.
- **Skipping a version:** to release a higher version than the changesets give (for example `5.5.0` instead of
  `5.4.0`), run `gh variable set STABLE_MIN_VERSION --body 5.5.0`. The bot rebuilds the `release(stable)` PR with that
  version and renames its `CHANGELOG.md` section. A lower or equal value has no effect, so the variable can stay.
- **Approving a stable release:** the build creates a draft GitHub release with the files and notes, and waits for an
  approval of the `release` environment. Check the draft first. When both stores have accepted the build, the bot
  publishes the release, which creates the tag, and then announces it on Discord. After a rejected approval, delete the
  draft. The version stays free, so you can start **Release Stable** by hand on `stable` to try it again.
- **Delayed Chrome release:** a stable release goes live on the Chrome Web Store as soon as it passes review. To
  publish it by hand instead, run `gh variable set RELEASE_MODE --body staged` before merging the `release(stable)`
  PR, then click **Publish** in the Chrome Web Store dashboard after review. Firefox and Discord are not delayed.
  Run `gh variable delete RELEASE_MODE` afterwards.
- **Sync:** after every stable release the bot opens `chore(sync): merge stable into master` and the
  `enhancer-release` app merges it with a merge commit on its own. Do not merge it by hand.
  - The bot only does this when every commit on `stable` that is not on `master` is a cherry-pick of a `master`
    commit with the same changes, a `release(stable): vX.Y.Z` commit that only changes the version, adds lines to
    `CHANGELOG.md` and deletes used changesets, or a merge that adds nothing. Conflicts from cherry-picks are then
    resolved to `master`'s side, so merging the PR only changes the version, `CHANGELOG.md` and the released
    changesets. The workflow checks all of this again before merging.
  - Otherwise the workflow comments on the PR. Resolve the conflicts on `sync-stable` if needed (merge `master`
    into it, never touch `stable`), review the branch and add the `merge-sync` label. The label path only merges
    a single merge of the current `stable`; a conflict resolution cannot be verified, so review it first. If the
    labelled run fails, remove and re-add the label after the bot rebuilds the branch.

Never open PRs into `stable` or `canary` yourself; they only take the bot PRs above. The `master-merge-method`
ruleset only allows squash on `master`; only the `enhancer-release` app can bypass it. GitHub rejects the app's
merge commit unless its bypass is `always`, so its key only lives in environments that deploy from protected
branches.

The bot branches `release-stable`, `release-hotfix` and `sync-stable` are protected by the `release-bot-branches`
ruleset: only the `enhancer-release` app and maintainers can create, push to or delete them. The bot pushes and
opens its PRs as the app, so the real CI runs on them. When a maintainer pushes a conflict resolution to
`sync-stable`, the workflow comments with `git show --remerge-diff`, which shows only what was changed by hand.
`release-merge-method` only allows merge commits on `stable` and `canary`, and nobody can bypass it. A review
bypass therefore cannot pick the wrong method. Squash or rebase on a release branch would give the same changes
new commit hashes, and the branches would drift apart. The `release-tags` ruleset and immutable releases keep
`v*` and `canary-*` tags and release assets from being created, moved, deleted or replaced by anyone but the
release workflows (which create releases as the app) and maintainers. Release PRs into `stable` and `canary` need an
approval from `enhancer-admins`, release workflows started by hand check that the actor is admin or maintain, and
the bot ignores release PR ticks unless a maintainer or the bot saved them.

One-time setup: create the `enhancer-release` GitHub App (contents, pull requests and workflows write) and install
it on this repository only, run `bun run release:setup-branches`, then store the app's client ID in the
`RELEASE_APP_CLIENT_ID` repository variable and its private key in the `RELEASE_APP_PRIVATE_KEY` secret of both
the `release-sync` and `release-bot` environments (never as a repository secret: every workflow could read it).
Finally run `bun run release:setup-secrets`. Both channels publish from one store account, so they share the
`release` environment; `release-announce` only deploys from `stable`, `release-sync` only from `master`, and
`release-bot` only from `master`, `stable` and `canary`. Canary changelogs go to a separate Discord channel: store
its webhook as `DISCORD_CHANGELOG_WEBHOOK` in the `release-announce-canary` environment, which only deploys from
`canary`.

Stable release notes and the stable Discord changelog use the version's section of `CHANGELOG.md`. Discord shows the
first 5 fixes without credits and links the release for the rest. Each line in `CHANGELOG.md` links
the pull request that added the changeset; cherry-picked commits are traced back to it through their `cherry picked
from commit` line. A stable release without changesets lists its pull requests instead. Canary release notes list
the pull requests merged since the previous Canary, and its Discord changelog lists the changesets added since then.
Extension IDs are public and live in `manifest.config.ts` and the release workflows.

## Project Scripts

| Command                   | Description                      |
|---------------------------|----------------------------------|
| `bun run dev`             | Development mode with hot reload |
| `bun run build`           | Production build                 |
| `bun run pack`            | Create distribution packages     |
| `bun run pack:canary`     | Create Canary packages           |
| `bun test`                | Run the unit tests               |
| `bun run perf`            | Compare performance with master, see [testing](testing.md#performance) |
| `bun run typecheck`       | Run TypeScript type checking     |
| `bun run typecheck:watch` | Type checking in watch mode      |
| `bun run lint`            | Run oxlint                       |
| `bun run lint:fix`        | Run oxlint with autofixes        |
| `bun run format`          | Format sources with oxfmt        |
| `bun run format:check`    | Check formatting with oxfmt      |
| `bun run check`           | Run lint + format check          |

## Tech Stack

- **Runtime:** Bun
- **Language:** TypeScript
- **Framework:** Preact (React alternative)
- **Build Tool:** Vite
- **Linting:** Oxlint
- **Formatting:** oxfmt
- **Styling:** styled-components

## Code Style

The project uses [Oxlint](https://oxc.rs/docs/guide/usage/linter) for linting and
[oxfmt](https://oxc.rs/docs/guide/usage/formatter) for formatting. Configuration is in `.oxlintrc.json` and
`.oxfmtrc.json`.

Pre-commit hooks (via Husky) automatically run linting on staged files.

## Translations

Every text a user can see or hear from a screen reader has a key in `src/shared/i18n/en.json`, the source of truth.
Other languages come from [enhancer-app/i18n](https://github.com/enhancer-app/i18n), a Git submodule in `i18n/`. A key
missing there shows the English text.

```tsx
import { rich, t } from "$shared/i18n/i18n.ts";

t("follows.home.nobodyLive");
t("follows.home.refreshFailed", { platform: "Kick" });
t("account.page.badgesCollected", { count: 3 });
rich("welcome.intro.title", { em: (text) => <em>{text}</em> });
```

- Add only the English text here. Name keys after the place and role: `<area>.<place>.<role>`.
- To change the meaning or the placeholders of a text, add a new key. Translations of the old key would be wrong.
- Write whole sentences with `{placeholders}`. Never join translated pieces: word order and cases differ.
- Plurals use `_one`, `_few`, `_many`, `_other` and so on, picked from `count` by `Intl.PluralRules`.
- Call `t()` while rendering or in `initialize()`, never in a module-level constant: the language loads later.
- Do not import `i18n.ts` from the background worker. Setting `tags` stay in English, only search uses them.
- Arabic is written right to left: use logical CSS (`margin-inline-start`, `text-align: start`) and put
  `dir={textDirection()}` on the root of a new overlay, menu or popup.

### Translations in `i18n/`

- `bun install` downloads the submodule. If `i18n/` is empty, run `git submodule update --init`.
- Translations change in their own pull requests in `enhancer-app/i18n`. That repository copies the new `en.json` from
  `master` every night. To skip the wait, start its "Sync English texts" workflow by hand.
- Renovate opens a pull request that moves the submodule to the newest translations. To do it by hand, run
  `git submodule update --remote i18n` and commit the `i18n` change.
- To see a translation in the extension before it is merged, edit the file in `i18n/extension/` and build.
- Git needs `git worktree remove --force` for a worktree with a submodule. Check for uncommitted changes first.

#### Translate new texts

A pull request that adds texts here gets a matching one in `enhancer-app/i18n`:

1. Clone `enhancer-app/i18n` outside this repository and create a branch from its `main`.
2. Merge the newest `master` into your extension branch, then copy its `src/shared/i18n/en.json` to
   `extension/en.json`. The check rejects translations of keys that are not there.
3. Add the new keys to every other file in `extension/`. Look at where each text shows, and use the words that the
   file already uses for the same thing.
4. Run `bun scripts/check.ts --fix`, then `bun scripts/check.ts`. It lists every missing text and plural form.
5. Open the pull request and link the two to each other.

Merge the extension pull request first. The nightly copy removes translations of keys that `master` does not have yet.

#### Add a language

To add a language, extend `Language` in `src/types/shared/i18n/i18n.types.ts`, `LANGUAGE_NAMES` in `languages.ts` and
`LOADERS` in `i18n.ts`, and list it in `src/test/i18n.test.ts`. The JSON file goes to `enhancer-app/i18n`.

`bun test` fails on texts without a key, unused keys and lost placeholders. To list problems for some files only, run
`bun src/test/helpers/i18n-source.ts <part of the path>`.

## Troubleshooting

### Extension not loading changes

- Make sure you're using the `dist/` directory, not the project root
- Try removing the extension and re-adding it
- Check the browser console for errors

### Build errors

- Ensure you're using Bun (not npm/yarn/pnpm)
- Delete `dist/` and `node_modules/` and run `bun install` again
- Check that your Node.js version is compatible with Bun

### Development mode connection issues

- The extension uses a custom bridge element for worker communication
- Make sure no other extensions are interfering
- Try refreshing the page after rebuilding

## Next Steps

- Read about the [architecture](architecture.md) to understand how the code is organized
- See [testing](testing.md) for browser setups, screenshots and performance checks
