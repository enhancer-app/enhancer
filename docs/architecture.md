# Architecture

Enhancer runs the same module system on Twitch and Kick. Shared code lives in `src/shared/`, platform code in
`src/platforms/{twitch,kick}/`.

## Three contexts

The extension runs in three separate JavaScript worlds. The first two share the page's DOM, but no variables.

```
Page (main world)        src/index.ts, Platform, modules
    ↕ CustomEvents on the <enhancer-bridge> element
Content script           src/shared/worker/worker.bridge.ts
    ↕ chrome.runtime messages
Background               src/shared/worker/worker.background.ts, handlers, databases
```

1. `src/inject.ts` adds `index.js` to the page with a `<script>` tag.
2. `WorkerService` creates the `<enhancer-bridge>` element and sends `enhancer-message` events through it.
3. The bridge forwards them to the background and sends the reply back as `enhancer-response`.
4. The background finds the `MessageHandler` for the action in `HandlerRegistry`.

`WorkerService.start()` waits for the bridge's `enhancer-bridge-ready` event, so the first message is never lost.

### Add a worker action

1. Add the action with its payload and response to `WorkerApiActions` in `src/types/shared/worker/worker.types.ts`.
2. Create a handler that extends `MessageHandler` in `src/shared/worker/`. Handlers talk to databases directly, without a
   service layer in between.
3. Register it in `HandlerRegistry`.
4. Set who may call it in `src/shared/worker/enhancer-account/account-access.ts`, because scripts of Twitch and Kick can
   reach the bridge. Use `EXTENSION_PAGE_ACTIONS` when only extension pages need it, and `SENDER_PLATFORM_ACTIONS` when
   its `platform` must match the sender's site.
5. Call it with `workerService.send("actionName", payload)`.

## Platform start

`src/index.ts` picks the platform by hostname. `Platform.start()` then runs in this order:

1. Connect the bridge.
2. Load the settings into the cache.
3. Connect to the Enhancer API in the background, with up to five attempts. The start does not wait for it.
4. Run the platform's own `initialize()`.
5. Set up all modules from `getModules()`, then start the appliers.
6. Emit `extension:start`.

A module that fails to load is logged and skipped.

## Modules

Every feature is a module that extends `TwitchModule` or `KickModule`. Its `config` says when it runs:

```typescript
config: TwitchModuleConfig = {
	name: "my-module",
	appliers: [
		{
			type: "selector",
			selectors: [".some-element"],
			callback: this.run.bind(this),
			key: "my-module-main",
			once: true,
		},
		{
			type: "event",
			event: "extension:start",
			callback: this.start.bind(this),
			key: "my-module-start",
		},
	],
	enabled: () => this.settings().someFeatureEnabled,
};
```

`enabled` is checked on every run, up to twice per second, so keep it synchronous and cheap.

### Selector appliers

One shared `MutationObserver` starts a run when elements are added to the page:

- A run happens at most every 500 ms, or every 2 s in a hidden tab.
- Appliers without `once` also run every second. All appliers run at least every 5 s and after a settings change.
- Changes inside the platform's `ignoredMutationSelectors`, such as the chat list, do not start a run.
- `once` runs the callback once per element, tracked by an `enhanced` attribute.
- `cooldown`, `validateUrl`, `validateElement` and `useParent` narrow a run further.

### Event appliers

They subscribe to the platform's shared `nanoevents` emitter. Chat modules use them to handle one message at a time.
Common events are in `src/types/platforms/common.events.ts`. Each setting also has its own event, for example
`twitch:settings:chatImagesEnabled` or `global:settings:pinnedStreamersEnabled`.

### Add a module

1. Create `src/platforms/{twitch,kick}/modules/<feature>/<feature>.module.tsx`.
2. Extend `TwitchModule` or `KickModule` and define `config`.
3. Override `initialize()` if the module needs a one-time setup.
4. Add it to `getModules()` of the platform.

## Settings

`SettingsCache` in `src/shared/settings/settings.service.ts` keeps the platform settings and the global settings of a tab.

- **Read:** `this.settings()` and `this.globalSettings()` return the cache directly.
- **Write:** `this.updateSetting(key, value)`, `this.updateSettings(settings)` or `this.updateGlobalSetting(key, value)`.

A write goes to the background, which saves it and sends it to all tabs. Each tab updates its cache and emits
`extension:settings-refresh`. The settings are stored as one object with the defaults filled in, so a new default for an
existing key only reaches new users.

### Add a setting

1. Add the key to the settings type in `src/types/platforms/<platform>/`, or to `global-settings.types.ts` when both
   platforms share it.
2. Add its default in the platform's constants or in `global-settings.constants.ts`.
3. Add its definition to `modules/settings/settings.module.tsx`, or to `common-setting-definitions.ts` for both platforms.
   `dependsOn` nests it under another setting. Its texts are keys in `src/shared/i18n/en.json`.

## Databases

Background data lives in IndexedDB, with one database per area. Each one extends `Database` from
`src/shared/worker/database/database.ts`, which opens it, upgrades it and wraps transactions. Settings are also kept in
`chrome.storage.local`, so they survive when IndexedDB is not available.

`LocalBackup` in `src/shared/worker/local-backup/` keeps copies of watch time, pins and channel links in
`chrome.storage.local`, packed with gzip. When the browser deleted a database, it is filled from the first valid copy in
the same transaction that creates it, so nothing can write to it before. For each kind of data there are 8 copies:

- 1 latest copy, overwritten in place. Watch time at most once an hour, pins and links a second after a change.
- 4 periodic copies, at least 3 days apart.
- 3 monthly copies, the last one of each finished month.

Periodic and monthly copies never change. They are replaced only by newer ones, never because of their age. A new method
that changes this data must call `notifyChange()`, or its change is copied only after the next start of the background.

`WatchtimeAccumulator` collects the watched channels and writes five seconds of watch time for each of them every five
seconds.

## UI

Components use Preact and `styled-components`, defined at the top of the same file. `react` and `react-dom` point to
`preact/compat`. Modules mount them with `render()` into elements found by selector appliers.

- The brand color comes from `ACCENT` in `src/shared/theme/accent.ts`, because Canary has its own palette.
- Twitch modules can use Twitch's CSS variables, such as `--border-radius-medium`.

## Performance patches

`performance-patches` modules speed up Twitch and Kick themselves, with small CSS changes. A patch runs only while the
page matches the tested structure, and it undoes its changes when the page no longer does. See
`src/shared/module/helpers/performance-patches.helper.ts`.
