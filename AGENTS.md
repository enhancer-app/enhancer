# Enhancer

Manifest V3 browser extension that adds features to Twitch and Kick. TypeScript, Preact, styled-components, Vite, Bun.

## Commands

| Command             | Use it                                                                         |
|---------------------|--------------------------------------------------------------------------------|
| `bun run check`     | Lint and format check. `bun run lint:fix` and `bun run format` fix what they can |
| `bun run typecheck` | Types                                                                          |
| `bun test`          | Unit tests                                                                     |
| `bun run pack`      | Production build in `dist/`, to load in a browser                              |
| `bun run perf`      | Compares the performance of your branch with master on live Twitch             |

A change is ready when `check`, `typecheck` and `test` pass. CI runs all three.

## Where to read more

- [docs/architecture.md](docs/architecture.md): before you add a module, setting, worker action or database.
- [docs/testing.md](docs/testing.md): before you test in a browser, take screenshots or measure performance.
- [docs/development.md](docs/development.md#releasing): before you touch a release, a release workflow or a bot PR.
- [.agents/skills/enhancer-pr](.agents/skills/enhancer-pr/SKILL.md): the steps from a request to a finished pull request.
  Follow it for every change that ends in one.

Skills live in `.agents/skills/`. Claude Code only reads `.claude/skills/`, so each skill has a short pointer there with
the same header.

## Code map

- `src/platforms/{twitch,kick}/modules/<feature>/`: one folder per feature. Many features exist on both platforms, so
  check whether a fix is needed in both.
- `src/shared/`: code for both platforms. `src/shared/worker/` runs in the background, apart from `worker.service.ts`
  (page) and `worker.bridge.ts` (content script).
- `src/pages/`: extension pages, built to `dist/<page>.html`.
- `src/types/`: shared types. Props and types used by one file stay in that file.
- `i18n/`: submodule with the translations. English is in `src/shared/i18n/en.json`.
- `src/test/`: unit tests. Vite defines `__channel__`, `__version__` and `__environment__`. A test that loads code using
  them sets them on `globalThis` first, as in `src/test/accent-theme.test.ts`.

## Rules the code does not show

**Contexts.** Page code (`src/index.ts`), the content script and the background are separate JavaScript worlds. They
only exchange messages, see the architecture guide.

- `WorkerService.start()` must wait for `enhancer-bridge-ready` before the first message, or that message is lost.
- Scripts of Twitch and Kick can reach the bridge too. Give every new worker action its access rule in
  `src/shared/worker/enhancer-account/account-access.ts`.

**Settings.** `this.settings()` and `this.globalSettings()` read a local cache, so they are synchronous. Never send a
worker message to read a setting.

- `updateSetting()` saves in the background. The cache changes after the reply, and all tabs get a broadcast.
- All settings are stored together, defaults included. A new default for an existing key does not reach current users.

**Twitch and Kick own the page.** Both are React apps, and 7TV adds Vue on top.

- Change text or attributes, or add your own element. Replacing or removing their nodes breaks chat.
- Mount Preact with `render()`, and unmount it when its host element leaves the page. Both sites change channels without
  a reload, so forgotten components keep running.
- Check a selector in every state of the element: collapsed sidebar, theatre mode, VOD, signed out.

**Text.** Every text that people see or a screen reader reads goes through `t()` or `rich()` from `$shared/i18n/i18n.ts`.
`bun test` enforces it. See [Translations](docs/development.md#translations).

- Add only the English text here. Translate every new text in the same task: open a second pull request in
  `enhancer-app/i18n` with all its languages. Follow
  [Translate new texts](docs/development.md#translate-new-texts).
- To change the meaning or the placeholders of a text, add a new key.
- Never call `t()` at module level, and never import `i18n.ts` in the background or the bridge.
- Arabic is right to left. Use logical CSS properties, and `dir={textDirection()}` on the root of an overlay or menu.

**Style.**

- Use `ACCENT` from `$shared/theme/accent.ts` for the brand color. Canary has a different one.
- Never use `·` as a separator in UI text.
- Write a comment only for what the code cannot say, in at most two lines.

## Performance

People keep a stream open for hours, so repeated work matters most. A pull request must not make either site slower.
Reviewers treat a broken rule below as a finding.

- **No `:has()` on `body` or another large ancestor.** One such rule slowed every channel switch on Kick from 1.4 s to
  2.5 s (#381). Set an attribute from code and select that.
- **No new `MutationObserver` on `body` or the whole chat.** Use a selector applier. If you need an observer, watch the
  smallest element and only the attributes you read.
- **Handle one chat message at a time.** Never scan the whole chat for each new message.
- **No layout reads in loops or per message**, such as `getBoundingClientRect()`, `offsetHeight` or `scrollHeight`.
- **A feature that is off costs nothing:** no observer, listener, timer or style.
- **Clean up after a channel switch:** observers, listeners, timers and Preact trees.

Run `bun run perf` when you change an applier, an observer, a timer, page-wide CSS, or code for the chat, sidebar or
player. Turn on the feature with `--set key=true`. Fix a `regression` before you open the pull request, and put the
table in its description. The script only covers Twitch. See [docs/testing.md](docs/testing.md#performance) for Kick.

## Pull requests

- Branch from a fresh `origin/master` and open the pull request into `master`.
- The title follows Conventional Commits, for example `fix(kick): keep channel links correct`. CI allows `feat`, `fix`,
  `bugfix`, `perf`, `refactor`, `docs`, `style`, `test`, `chore`, `ci` and `release`.
- `feat`, `fix`, `bugfix` and `perf` need a changeset, see [.changeset/README.md](.changeset/README.md). The bot writes
  `CHANGELOG.md`, so never edit it.
- Fill in the template. Tick only the setups you really tested, and say what you could not test.
- Show visible changes with before and after screenshots in the description. Do not commit them.
- [tidy](https://github.com/enhancer-app/tidy) (`peepo-review`) reviews every pull request and each new commit. Check each
  finding in the code. Fix it, or explain in its thread why not, then resolve the thread.
- An agent ends the description with its model and variant (the reasoning level), for example
  `I created this PR with Claude Opus 5.6 (high).` Use what your session shows. Leave out the variant when you cannot see
  it, and never guess.
- Merging needs an approval from a maintainer. Agents merge only when the user asks for it.

## Releases

Everything lands on `master` first. From there it goes to two separate channels:

```
feature PR ──squash──> master ──> release(canary) PR ──merge──> canary   Enhancer Canary, all of master
                          └─────> release(stable) PR ──merge──> stable   Enhancer, only the ticked changes
```

- A bot keeps both release pull requests open and up to date. Merging one publishes that channel to the Chrome and
  Firefox stores. Canary is not a required step before stable.
- After a stable release the bot merges `stable` back into `master` by itself.
- A hotfix is a normal pull request into `master`. Then only its change stays ticked in the `release(stable)` PR.
- Never push to `canary` or `stable`, and never open your own pull request into them.
