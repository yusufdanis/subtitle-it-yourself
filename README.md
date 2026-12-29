# Subtitle It Yourself

A Chrome extension that shows your own subtitle files over films and series on streaming sites. For when you have found the right subtitles, but the site doesn't offer them.

**[Get it from the Chrome Web Store](https://chromewebstore.google.com/detail/subtitle-it-yourself/cgbinmhihahcmjfgncookngacjcgbfid)**

![A film with English and Spanish subtitles](store/images/1-playing.png)

- **Drop a file on the picture**, or choose one in the player. It is remembered for that film or episode, together with its timing.
- **Two languages at once**, one below the other.
- **Your look:** size, height, colours, background, edge, font, bold.
- **In time:** earlier and later in steps of 0.1 s, or click the line you hear. That also corrects files made for another frame rate, which drift apart during the film.
- **Reads what you find online:** .srt, .vtt, .ass, .ssa and MicroDVD .sub, in Unicode and in the older encodings of some 30 languages.
- **Private:** no account, no server, no tracking. Your files stay in your browser.

## Where it works

| Site | Addresses |
|---|---|
| Prime Video | primevideo.com, and for the US, the UK, Germany and Japan the Prime Video pages of amazon.com, amazon.co.uk, amazon.de and amazon.co.jp |

Tested on primevideo.com. The Amazon pages have the same player, but nobody has tried them with an account from there yet, so reports are welcome. The extension doesn't run on Amazon's ordinary shop pages, so open the film from the Prime Video section.

In Chrome 130 or newer, and it should work in other browsers built on it, such as Edge, Brave, Opera and Vivaldi. It does not work in the sites' own apps, or in the small picture-in-picture window, which holds only the video.

More sites can be added: everything about a site is in one file. [CONTRIBUTING.md](CONTRIBUTING.md) shows how.

## Install

[Add it from the Chrome Web Store](https://chromewebstore.google.com/detail/subtitle-it-yourself/cgbinmhihahcmjfgncookngacjcgbfid). If a streaming page was already open, reload it.

Or load it from this repository, for example to change something in it:

1. Download this repository (**Code → Download ZIP**) and unpack it somewhere it can stay.
2. Open `chrome://extensions` and turn on **Developer mode** at the top right.
3. Click **Load unpacked** and choose the `extension` folder inside it.
4. If a streaming page was already open, reload it.

## Use

Start a film and drop a subtitle file on the picture. For everything else, click the subtitle button in the player. It shows when you move the mouse, just left of the site's own buttons.

| Key | What it does |
|---|---|
| V | subtitles on or off |
| G, H | 0.1 s earlier, 0.1 s later (with Shift: 0.5 s) |
| −, + | smaller, larger |
| O | opens and closes the settings |

The keys work while a film is open, and can be switched off in the settings.

**Too early or too late?** Press G or H, or click **Match by a line you hear…** and then the line, at the moment you hear it. If they drift apart during the film, do this twice: once near the start, and once at least 10 minutes later. That corrects the speed as well.

**Wrong letters?** The encoding is recognised by itself. If it guesses wrong, choose another one under **Letters look wrong?**

**Good to know**

- Ads and opening clips can push the player's clock ahead of the film. The extension corrects that from the site's seek bar, so if the subtitles are off after an ad, move the mouse once.
- For a series, the site says which episode is playing only while the title is on screen. If an episode's subtitles don't appear, move the mouse once.
- The site's own subtitles are separate. If both show, turn the site's off.
- Advert lines that subtitle sites put into their files are left out.

## Privacy

The extension stores your files and settings in your browser and sends nothing anywhere. It runs only on the sites listed above. The popup behind its toolbar icon has a button that deletes all saved films and files. More in [PRIVACY.md](PRIVACY.md).

## Development

There is no build step: Chrome loads the `extension` folder as it is.

```sh
npm install
npx playwright install chromium
npm test           # all tests: the logic in Node, the extension in a test browser on a stand-in player
npm run package    # dist/subtitle-it-yourself-<version>.zip for the Chrome Web Store
npm run images     # draws the icons and the pictures in store/images again
```

| Where | What |
|---|---|
| `extension/src/main.js` | follows the player, ties everything together |
| `extension/src/sites/` | what is different on each site |
| `extension/src/parse.js`, `encoding.js`, `language.js` | reading subtitle files |
| `extension/src/timing.js`, `clock.js` | delay and speed; film time in spite of ads |
| `extension/src/library.js` | what is remembered |
| `extension/src/ui.js`, `widgets.js`, `style.js` | the subtitles on screen, the button and the settings |
| `extension/popup/` | the toolbar icon's popup |

## Licence

[MIT](LICENSE). This project is not connected with Amazon or any other streaming service. The names of the sites are used only to say where it works.
