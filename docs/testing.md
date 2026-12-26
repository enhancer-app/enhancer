# Testing

## Unit tests

`bun test` runs the tests in `src/test/` and `scripts/`. A bug fix comes with a test that fails without the fix, when the
logic can be tested without a browser.

## Browser tests

Test every change that people can see on the live site.

1. Run `bun run pack`.
2. Load `dist/` as an unpacked extension, or reload it in `chrome://extensions`.
3. Fully reload the Twitch or Kick page. An open tab keeps the old code.

### Setups

Test with one third-party extension at a time and disable the others, so you know which one causes a problem.

| Twitch                             | Kick          |
|------------------------------------|---------------|
| No other extension                 | No other extension |
| 7TV (3.x)                          | 7TV           |
| Legacy 7TV (1.x), never with 3.x   | NipahTV       |
| BetterTTV                          |               |
| FrankerFaceZ                       |               |

An enabled extension is not always running. Confirm it by its own UI or its elements in the chat. On Kick, 7TV 3.x needs
the optional permission for `kick.com`.

### Results

- **PASS:** the other extension was running and the feature worked.
- **FAIL:** you reproduced a problem in a setup you confirmed.
- **BLOCKED:** the setup did not work, for example an extension is missing or does not start. Say what you tried.

Also say what you simulated, such as a nickname or a setting, and what you did not test, such as a signed-in account.

### Screenshots

Take the "before" shot on a build of `master` and the "after" shot on your build, in the same setup and with the same
crop. The change must be obvious at a glance. Pick example data that shows it, such as a decorative font for a font
change. Add the images to the pull request description, not to the repository.

### Browser automation

Any tool works that can load an unpacked extension and send real mouse input. Google Chrome ignores the
`--load-extension` flag, so use Edge, Brave or Chromium.

- Keep only one Enhancer build enabled. A test profile can hold another one.
- Find extensions by name and version. Their IDs differ between profiles.
- After a new build, reload the extension and then the page.
- Use real pointer input for hover. `dispatchEvent()` does not trigger CSS `:hover`.
- Mute the tab before it opens a stream.
- The login pages of Twitch and Kick reject a tab with DevTools attached. Disconnect the tool, and let the user sign in by
  hand in a new tab.

With the Multi-CDP MCP server, load the build through `devExtensionPaths: ["<worktree>/dist"]`, find extensions with
`cdp_extension_list` and reload the build with `cdp_extension_reload`.

## Performance

### Twitch

```bash
bun run perf                            # your working tree against the point where it left origin/master
bun run perf --set emoteBarEnabled=true # the same, with a feature turned on in both builds
```

`--set` takes any setting of the platform or any global one, and stops at a name your build does not have.

The script builds both versions and opens each one in a hidden, muted and signed-out browser. There it switches
channels in the sidebar with a real mouse and watches each stream for a few seconds. It takes about eight minutes.

Two costs decide the result: the time spent in Enhancer's own scripts, and the time the page spends on styles and
layout after a channel switch, which grows with slow CSS and layout reads. The other rows, such as the whole main thread,
depend mostly on the channel and on Twitch. They are there to read, not to judge.

| Result       | Meaning                                                             | Do                                          |
|--------------|---------------------------------------------------------------------|---------------------------------------------|
| `same`       | No difference larger than the normal spread                         | Nothing                                     |
| `faster`     | Clearly faster                                                      | Nothing                                     |
| `regression` | At least 15% slower, and slower in at least 80% of all sample pairs | Find the cause and fix it                   |
| `unclear`    | The median is slower, but the samples overlap                       | Run it again with `--rounds 4`              |
| `no data`    | Fewer than five valid samples                                       | Look at the screenshots in the report folder |
| `info`       | Shown for context, never judged                                     | Look closer when it changes a lot           |

The script does not see everything. It is signed out, it only loads Enhancer, and it does not judge when Enhancer makes
Twitch's own code do more work. A `same` does not replace the rules in `AGENTS.md`.

Run it on an idle computer: builds and other browsers distort the result. If a new feature needs more work by design,
say so in the pull request and show the numbers. If Twitch blocks the browser, stop and do not retry in a loop.

### Kick

Kick blocks the hidden browser, so `bun run perf` does not support it. Compare both builds by hand in the browser you
use for testing:

1. Use the same channels, tab, window size and video quality. Take turns: before, after, after, before.
2. Click channels in the sidebar with the real mouse, at least eight switches for each build.
3. For the first five seconds after each click, add up the `longtask` entries of a `PerformanceObserver`, and the
   `forcedStyleAndLayoutDuration` of the scripts in its `long-animation-frame` entries.
4. Drop samples from a hidden tab (`document.visibilityState`). It draws once per second, which inflates the times.
5. Report the median and range of each build. It is a regression when the ranges barely overlap.
