# Contributing

Bug reports are welcome. The most useful ones say which site and country, which browser, and what the player showed at that moment. Please don't attach subtitle files or pictures of films: they belong to somebody.

Before a pull request, run `npm test`. It takes about a minute.

## Adding a site

Everything the extension knows about a site is in one file, for example `extension/src/sites/prime-video.js`. The rest works with what that file returns, so a new site needs four things.

**1. A file in `extension/src/sites/`** that sets `SubtitleItYourself.site` to an object with these functions:

| Function | Returns |
|---|---|
| `player()` | the element of the open player, or `null`. It has to be the one that goes full screen, or inside it, because the subtitles are drawn in it. |
| `video(player)` | the `<video>` that is playing, or `null` |
| `controls(player)` | `null` while the site's buttons are hidden, otherwise `{ button, fade, clear }`: the rectangle of the leftmost button (ours goes left of it), the opacity of the bar from 0 to 1, and the y above which the text has to stay (or `null`) |
| `title(player)` | `{ title, episode }` while the player shows them, otherwise `null`. `episode` is empty for films. |
| `page()` | the film's name as the page gives it, for the time before the player has shown one. May be empty. |
| `ad(player)` | whether an ad is playing |
| `bar(player)` | the seek bar's place from 0 to 1, or `null` while it can't be read |
| `length(player, video)` | the film's length in seconds without ads, or `null` |

If `controls` always returns `null`, the button appears in the top right corner instead. That is a good way to start.

**2. An entry in `extension/manifest.json`** under `content_scripts`, with the site's addresses and the same list of files, except for the site's own. Keep the addresses as narrow as the site allows. When an update adds addresses here, Chrome turns the extension off for people who already have it until they agree. `optional_host_permissions` and a button in the popup avoid that, which will be worth it from the second site on.

**3. A stand-in for its player in `test/sites/`,** and a test. It should copy the habits the extension depends on, such as when the title is in the page and how ads show up, but none of the site's own code or pictures.

**4. The site's name** in `README.md`, `extension/popup/popup.html` and `store/listing.md`.

The extension only draws over the player. Please keep it that way: nothing that touches the video itself, its protection, ads or accounts.
