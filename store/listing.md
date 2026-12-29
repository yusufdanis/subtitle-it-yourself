# Chrome Web Store listing

The item: https://chromewebstore.google.com/detail/subtitle-it-yourself/cgbinmhihahcmjfgncookngacjcgbfid

What to fill in on the store's pages. The pictures are in `store/images/`, the package comes from `npm run package`.

## Store listing

**Title** and **summary** come from `extension/manifest.json`.

**Description**

```text
No subtitles for the film, or not in your language? Subtitle it yourself: drop your own subtitle file on the picture and watch.

Subtitle It Yourself shows subtitle files from your computer over films and series on streaming sites. It works on Prime Video in the browser: on primevideo.com, and in the US, the UK, Germany and Japan also on the Prime Video pages of Amazon's own site.

• Drop a file on the picture, or choose one in the player. It is remembered for that film or episode, together with its timing.
• Two languages at once, one below the other.
• Your size, height, colours, background, edge and font.
• Too early or too late? Move them in steps of 0.1 s, or click the line you hear. That also corrects files made for another frame rate, which drift apart during the film.
• Reads .srt, .vtt, .ass, .ssa and MicroDVD .sub files, in Unicode and in the older encodings of some 30 languages.
• Stays out of the way: its button sits beside the player's own and hides with them. There are keys for what you need during a film.

HOW TO START
1. Start a film or an episode.
2. Drop a subtitle file on the picture, or click the subtitle button in the player and choose one.
Was the page already open when you added the extension? Reload it once.

PRIVATE
No account, no server, no tracking. Your files, the names of the films they belong to and your settings are saved in your browser and are never sent anywhere. You can delete them at any time.

GOOD TO KNOW
• You bring your own files. The extension has no subtitles in it, doesn't search for any, and isn't made for writing them.
• It doesn't work in the sites' own apps, or in the small picture-in-picture window.

Open source, MIT licence: https://github.com/yusufdanis/subtitle-it-yourself

This extension is not connected with Amazon or any other streaming service.
```

**Category** Entertainment. **Language** English.

**Graphics**

| Field | File |
|---|---|
| Store icon | `extension/icons/128.png` |
| Screenshots | `1-playing.png`, `2-drop.png`, `3-settings.png`, `4-match.png` |
| Small promo tile | `tile-440x280.png` |
| Marquee promo tile | `marquee-1400x560.png` |

**Homepage URL**

```text
https://github.com/yusufdanis/subtitle-it-yourself
```

**Support URL** (and turn off the store's own support hub)

```text
https://github.com/yusufdanis/subtitle-it-yourself/issues
```

**Mature content** No.

## Privacy

**Single purpose**

```text
Shows subtitle files that the user chooses over the film or series that is playing on a supported streaming site.
```

**Reason for `storage`**

```text
Remembers the subtitle files the user adds, which film or episode they belong to, their timing, and the user's settings such as size and colours. Everything stays in the extension's local storage in the browser.
```

**Reason for `unlimitedStorage`**

```text
The subtitle files themselves are kept, so that they are there again when the user goes on watching. Two languages for one film take about 200 KB, so the normal limit of 10 MB would be reached after about 50 films.
```

**Reason for the host access**

```text
The subtitles are drawn inside the site's video player and have to follow it. The content script reads the player's time, the title of the film or episode and the place of the player's buttons, and adds the subtitles, one button and a settings panel. It runs only on the streaming sites named in the description. On Amazon's shops that means the Prime Video pages (/gp/video/), not products, orders or accounts.
```

**Remote code** No. All code is in the package.

**Data usage** No category applies: the files, titles and settings are stored on the user's own device and never sent anywhere. If there is a box **I do not collect any user data**, tick that one. The three statements below it are true for this extension.

**Privacy policy URL**

```text
https://github.com/yusufdanis/subtitle-it-yourself/blob/main/PRIVACY.md
```

## Test instructions

No user name or password.

```text
Needs a Prime Video account.
1. Save these three lines as test.srt:
1
00:00:00,000 --> 03:00:00,000
It works
2. Play any film on primevideo.com or amazon.com/gp/video.
3. Drop test.srt on the picture: "It works" appears at the bottom.
4. Press O, or click the subtitle button at the top right of the player, for size, colours and timing.
5. Reload the page and play the film again: the subtitle is remembered.
```

## Distribution

Free, public, all regions.
