# Changelog

## 5.7.0

### Minor Changes

- Show Enhancer badges, custom nicknames, fonts and glow in Twitch and Kick chat replays. ([#439](https://github.com/enhancer-app/enhancer/pull/439) by [@igorovh](https://github.com/igorovh))

### Patch Changes

- Refresh settings and show stream previews, emotes and chat examples in the welcome tour. ([#437](https://github.com/enhancer-app/enhancer/pull/437) by [@igorovh](https://github.com/igorovh))
- Twitch: Show chat restrictions as a compact label above the emote bar. ([#438](https://github.com/enhancer-app/enhancer/pull/438) by [@igorovh](https://github.com/igorovh))

## 5.6.0

### Minor Changes

- Show bradygoo.com images in chat, and ask before opening an image from a site that is not on your trusted list. ([#414](https://github.com/enhancer-app/enhancer/pull/414) by [@igorovh](https://github.com/igorovh))
- Add Polish and Arabic interface languages, picked from the browser language or in the settings. ([#393](https://github.com/enhancer-app/enhancer/pull/393) by [@igorovh](https://github.com/igorovh))
- Choose whether the merged follow list shows on Twitch, Kick or both. ([#398](https://github.com/enhancer-app/enhancer/pull/398) by [@igorovh](https://github.com/igorovh))
- Twitch: Right-click a recommended channel in the left sidebar to mark it as Not Interested. ([#421](https://github.com/enhancer-app/enhancer/pull/421) by [@igorovh](https://github.com/igorovh))
- Show the total number of pages in the watchtime list and export long lists faster. ([#399](https://github.com/enhancer-app/enhancer/pull/399) by [@igorovh](https://github.com/igorovh))

### Patch Changes

- The nickname glow now keeps the right shadow when someone switches to another 7TV paint. ([#382](https://github.com/enhancer-app/enhancer/pull/382) by [@igorovh](https://github.com/igorovh))
- Twitch: Show chat notices such as "Message Not Sent" above the emote bar, so the emotes stay next to the input. ([#428](https://github.com/enhancer-app/enhancer/pull/428) by [@igorovh](https://github.com/igorovh))
- Fix the font on the welcome, consent and followed channels pages, and small mistakes in English texts. ([#393](https://github.com/enhancer-app/enhancer/pull/393) by [@igorovh](https://github.com/igorovh))
- Show how often you can change your chat style and unlock it on its own when the wait is over. ([#391](https://github.com/enhancer-app/enhancer/pull/391) by [@igorovh](https://github.com/igorovh))
- Kick: Stop showing messages twice when you group chat messages with 7TV enabled. ([#420](https://github.com/enhancer-app/enhancer/pull/420) by [@igorovh](https://github.com/igorovh))
- Twitch: Keep avatars in the merged follow list square when FrankerFaceZ turns off rounded avatars. ([#400](https://github.com/enhancer-app/enhancer/pull/400) by [@igorovh](https://github.com/igorovh))
- Start the merged follow list with 5 channels, let you collapse it back to them, and remember how far you expanded it on both Twitch and Kick. ([#400](https://github.com/enhancer-app/enhancer/pull/400) by [@igorovh](https://github.com/igorovh))
- Kick: Keep the merged follow list in place while a page loads instead of showing it, removing it and loading it again. ([#404](https://github.com/enhancer-app/enhancer/pull/404) by [@igorovh](https://github.com/igorovh))
- Count pinned channels in the size of the merged follow list, so it starts with exactly 5 channels and "Show more" adds new ones at the end. ([#408](https://github.com/enhancer-app/enhancer/pull/408) by [@igorovh](https://github.com/igorovh))
- Hide only the last 5 channels of the merged follow list on "Show less", instead of going straight back to the first 5. ([#412](https://github.com/enhancer-app/enhancer/pull/412) by [@igorovh](https://github.com/igorovh))
- Twitch: Keep the newest chat message fully visible when consecutive messages are grouped. ([#397](https://github.com/enhancer-app/enhancer/pull/397) by [@igorovh](https://github.com/igorovh))
- Twitch: Show the pin star in the collapsed sidebar again and keep it after you expand the sidebar. ([#394](https://github.com/enhancer-app/enhancer/pull/394) by [@igorovh](https://github.com/igorovh))
- Twitch: Show the stream delay in Mod View, and make the latency reducer and local watchtime work there. ([#405](https://github.com/enhancer-app/enhancer/pull/405) by [@igorovh](https://github.com/igorovh))

## 5.5.0

### Minor Changes

- Twitch: Add an option to send emotes from the emote bar with a single click, without holding Ctrl. ([#379](https://github.com/enhancer-app/enhancer/pull/379) by [@igorovh](https://github.com/igorovh))

### Patch Changes

- Combine custom nicknames, fonts and glow with 7TV nickname paints in chat. ([#380](https://github.com/enhancer-app/enhancer/pull/380) by [@igorovh](https://github.com/igorovh))
- Kick: fix lag when switching channels and in chat after pointing at a channel in the sidebar. ([#381](https://github.com/enhancer-app/enhancer/pull/381) by [@igorovh](https://github.com/igorovh))
- Center the stream delay indicator together with its ring in the chat header. ([#375](https://github.com/enhancer-app/enhancer/pull/375) by [@igorovh](https://github.com/igorovh))

## 5.4.0

### Minor Changes

- Add a Group messages setting (Chat → Messages) that shows the name above each message and only once for consecutive messages from the same user. ([#314](https://github.com/enhancer-app/enhancer/pull/314) by [@igorovh](https://github.com/igorovh))
- Enable Performance patches under Experimental to simplify the viewer count and chat layout on Twitch or skip rendering closed emote pickers and stream glow on Kick. ([#364](https://github.com/enhancer-app/enhancer/pull/364) by [@igorovh](https://github.com/igorovh))
- Twitch: Add a Join and leave messages setting (Chat → Messages) that shows who joined or left the chat. ([#318](https://github.com/enhancer-app/enhancer/pull/318) by [@igorovh](https://github.com/igorovh))
- Show the real username in a tooltip when you hover a custom Enhancer nickname in chat. ([#321](https://github.com/enhancer-app/enhancer/pull/321) by [@igorovh](https://github.com/igorovh))
- Show a dot on the settings button and a notice in settings when a new Enhancer version has release notes. ([#323](https://github.com/enhancer-app/enhancer/pull/323) by [@igorovh](https://github.com/igorovh))
- Kick: Add a Message menu setting (Chat → Messages) that opens extra options when you right-click a chat message. ([#340](https://github.com/enhancer-app/enhancer/pull/340) by [@igorovh](https://github.com/igorovh))
- Log in to your Enhancer Account in the stable version too, not only in Enhancer Canary. ([#357](https://github.com/enhancer-app/enhancer/pull/357) by [@igorovh](https://github.com/igorovh))
- Show a one-time notice in the settings that invites users who skipped the welcome tour to take it, and add a Welcome tour button under About → Updates. ([#327](https://github.com/enhancer-app/enhancer/pull/327) by [@igorovh](https://github.com/igorovh))
- Show how close playback is to live with a ring next to the stream delay, and round the delay to tenths of a second. ([#366](https://github.com/enhancer-app/enhancer/pull/366) by [@igorovh](https://github.com/igorovh))
- Show image previews for prntscr.com links in chat. ([#309](https://github.com/enhancer-app/enhancer/pull/309) by [@igorovh](https://github.com/igorovh))
- Show a short welcome tour once after the first install. ([#315](https://github.com/enhancer-app/enhancer/pull/315) by [@igorovh](https://github.com/igorovh))
- Move Follows and the Emote bar out of Experimental into their own settings categories. ([#344](https://github.com/enhancer-app/enhancer/pull/344) by [@igorovh](https://github.com/igorovh))

### Patch Changes

- Use an orange accent across Enhancer Canary and keep its name on one line in the settings footer. ([#357](https://github.com/enhancer-app/enhancer/pull/357) by [@igorovh](https://github.com/igorovh))
- Twitch: Fix deleted messages moving back onto the same line as the name when chat messages are grouped. ([#348](https://github.com/enhancer-app/enhancer/pull/348) by [@igorovh](https://github.com/igorovh))
- Show only the Enhancer hover card for Stream Together channels in the Twitch sidebar. ([#330](https://github.com/enhancer-app/enhancer/pull/330) by [@igorovh](https://github.com/igorovh))
- Enhancer Account: Show the account name only after the profile loads, instead of a technical twitch-<id> name right after logging in. ([#320](https://github.com/enhancer-app/enhancer/pull/320) by [@igorovh](https://github.com/igorovh))
- Show only the Enhancer hover card for multistream channels in the Twitch sidebar and for Similar Channels on Kick. ([#325](https://github.com/enhancer-app/enhancer/pull/325) by [@igorovh](https://github.com/igorovh))
- Kick: Show the stream latency in the middle of the chat header and match followed channels in the sidebar to Kick's new look. ([#359](https://github.com/enhancer-app/enhancer/pull/359) by [@igorovh](https://github.com/igorovh))
- Stop losing settings when two changes are saved at once, report failed backups, and stop clearing data from bringing back follows. ([#310](https://github.com/enhancer-app/enhancer/pull/310) by [@igorovh](https://github.com/igorovh))
- Refresh Kick stream thumbnails on the Follows home page each time the live status updates. ([#349](https://github.com/enhancer-app/enhancer/pull/349) by [@igorovh](https://github.com/igorovh))
- Make the Twitch and Kick channel cards more compact, wrap long link lists, and show stream delay with color-coded signal bars. ([#363](https://github.com/enhancer-app/enhancer/pull/363) by [@igorovh](https://github.com/igorovh))
- Fix grouped messages hiding the name inside Channel Points rewards and subs, and joining the wrong person's group on Kick after a deleted message. ([#343](https://github.com/enhancer-app/enhancer/pull/343) by [@igorovh](https://github.com/igorovh))
- Encrypt the saved copy of your Enhancer Account profile and delete it as soon as you log out. ([#319](https://github.com/enhancer-app/enhancer/pull/319) by [@igorovh](https://github.com/igorovh))
- Remove the small uppercase labels above headings on the welcome page and the document review screen. ([#339](https://github.com/enhancer-app/enhancer/pull/339) by [@igorovh](https://github.com/igorovh))
- Describe the extension more clearly in the browser stores. ([#326](https://github.com/enhancer-app/enhancer/pull/326) by [@igorovh](https://github.com/igorovh))
- Ask for consent to share follows in a separate Enhancer window, and check which site each request comes from. ([#331](https://github.com/enhancer-app/enhancer/pull/331) by [@igorovh](https://github.com/igorovh))
- Reconnect to Enhancer servers with more spread-out retries after a server restart. ([#332](https://github.com/enhancer-app/enhancer/pull/332) by [@igorovh](https://github.com/igorovh))
- Grey out followed streams on the home page whose live status is out of date, and list them after the up-to-date ones. ([#334](https://github.com/enhancer-app/enhancer/pull/334) by [@igorovh](https://github.com/igorovh))
- Kick: Keep channel links and watch time correct when you go back or forward between streams. ([#362](https://github.com/enhancer-app/enhancer/pull/362) by [@igorovh](https://github.com/igorovh))
- Load pages faster by rendering the settings panel on first open, and stop tooltips from polling every frame. ([#311](https://github.com/enhancer-app/enhancer/pull/311) by [@igorovh](https://github.com/igorovh))
- Show the logo next to the name in About and in the settings footer. ([#357](https://github.com/enhancer-app/enhancer/pull/357) by [@igorovh](https://github.com/igorovh))
- Restore sidebar previews when you turn the merged follow list back on and hide the original list as soon as the merged list appears. ([#365](https://github.com/enhancer-app/enhancer/pull/365) by [@igorovh](https://github.com/igorovh))
- Kick: bring back the settings button, channel section, stream latency and real video time on Kick's new layout, and keep chat features working after opening a clip. ([#351](https://github.com/enhancer-app/enhancer/pull/351) by [@maksPodstawski](https://github.com/maksPodstawski))
- Twitch: Fix grouped messages keeping the text on the same line as the name with FrankerFaceZ. ([#345](https://github.com/enhancer-app/enhancer/pull/345) by [@igorovh](https://github.com/igorovh))
- Kick: Wait for the navigation bar to load before adding the settings button to prevent it from rendering twice. ([#361](https://github.com/enhancer-app/enhancer/pull/361) by [@igorovh](https://github.com/igorovh))
- Twitch: Hide the chatters counter on clips and VODs. ([#313](https://github.com/enhancer-app/enhancer/pull/313) by [@igorovh](https://github.com/igorovh))
- Use spacing and commas instead of middle dots in the Enhancer Account screens and the nickname hint. ([#324](https://github.com/enhancer-app/enhancer/pull/324) by [@igorovh](https://github.com/igorovh))
- Reduce the work Enhancer does on busy Twitch and Kick chats, especially when message grouping is off. ([#361](https://github.com/enhancer-app/enhancer/pull/361) by [@igorovh](https://github.com/igorovh))
- Polish the settings footer, account badges and platform labels, center the Enhancer button in Kick's top bar, and give Twitch channels a purple ring in the Kick sidebar. ([#368](https://github.com/enhancer-app/enhancer/pull/368) by [@igorovh](https://github.com/igorovh))
- New Enhancer logo in the toolbar, settings, extension pages and the Canary build. ([#357](https://github.com/enhancer-app/enhancer/pull/357) by [@igorovh](https://github.com/igorovh))
- Download tab and background logs together in one diagnostic file with a single click. ([#358](https://github.com/enhancer-app/enhancer/pull/358) by [@igorovh](https://github.com/igorovh))
