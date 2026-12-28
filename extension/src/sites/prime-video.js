// Prime Video, on primevideo.com and in Amazon's shops. Everything that depends on how this site builds
// its player is in here (last checked on primevideo.com on 2026-12-28). If the site changes and something
// stops working, fix it here. CONTRIBUTING.md explains what each part has to return.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  const part = (name) => document.getElementById(`atvwebplayersdk-${name}`);
  const shown = (node) => !!node && node.getClientRects().length > 0;

  // "1:02:03" → seconds
  const seconds = (node) => {
    const text = node?.textContent.trim() ?? '';
    return /^\d+(?::\d\d){1,2}$/.test(text) ? text.split(':').reduce((sum, p) => sum * 60 + Number(p), 0) : null;
  };

  // The seek bar and not the volume's, which stands upright
  const seekBar = (player) =>
    [...player.querySelectorAll('input[type="range"]')].find((input) => input.offsetWidth > input.offsetHeight && !input.closest('[id*="volume"], [class*="volume"]'));

  SIY.site = {
    // A closed player stays in the page, but hidden. Some versions of the site number them
    // (dv-web-player-2).
    player: () => [...document.querySelectorAll('[id^="dv-web-player"]')].find(shown) ?? null,

    // The largest one: ads can come in a video of their own.
    video(player) {
      let best = null;
      let size = 0;
      for (const video of player.querySelectorAll('video')) {
        const area = video.offsetWidth * video.offsetHeight;
        if (area > size) [best, size] = [video, area];
      }
      return best;
    },

    // The buttons are in the page only while they are on screen.
    controls(player) {
      const buttons = ['captions-toggle-button', 'mute-toggle-button', 'fullscreen-toggle-button', 'speed-control-button', 'settings-button']
        .map(part)
        .filter(shown);
      if (!buttons.length) return null;
      const left = (node) => node.getBoundingClientRect().left;
      const first = buttons.reduce((a, b) => (left(b) < left(a) ? b : a));
      // The bar fades in and out as a whole.
      let fade = 1;
      for (let node = first.parentElement; node && node !== player; node = node.parentElement) fade *= Number(getComputedStyle(node).opacity);
      const low = [part('time-indicator'), seekBar(player)].find(shown);
      return { button: first.getBoundingClientRect(), fade, clear: low?.getBoundingClientRect().top ?? null };
    },

    // Shown together with the buttons, but not while the age rating is in that corner. For a series
    // the episode is "S5 E6 Its name". (subtitle-text: the site's older layout)
    title(player) {
      const read = (names) => player.querySelector(names)?.textContent.trim() ?? '';
      const title = read('.atvwebplayersdk-title-text');
      return title ? { title, episode: read('.atvwebplayersdk-episode-info, .atvwebplayersdk-subtitle-text') } : null;
    },

    // "Prime Video: Its name", in Amazon's shops "Watch Its name | Prime Video", "Amazon.de: Its name
    // ansehen | Prime Video" or "Amazon.co.jp: Its nameを観る | Prime Video"
    page() {
      const name = document.title.replace(/^\s*(?:Prime Video|Amazon\.[a-z.]+)\s*:/i, '');
      const inShop = name.match(/^(.*)\|\s*Prime Video\s*$/i)?.[1].trim();
      return (inShop?.replace(/^Watch\s+|\s+ansehen$|\s*を観る$/i, '') ?? name).trim();
    },

    // The site's older layout keeps an empty box for it in the page all the time.
    ad: (player) => [...player.querySelectorAll('[class*="atvwebplayersdk-ad-timer"]')].some((node) => shown(node) && node.textContent.trim()),

    // Only together with the times beside it: without them the film's length without ads isn't known.
    bar(player) {
      const input = shown(part('time-indicator')) && seekBar(player);
      return input ? Number(input.value) / 100 : null;
    },

    // The time played and the time left leave the ads out; the video's own length may not.
    length(player, video) {
      const played = seconds(part('time-indicator'));
      const left = seconds(part('time-remaining-indicator'));
      const label = played !== null && left !== null ? played + left : null;
      const raw = Number.isFinite(video.duration) ? video.duration : null;
      if (label === null) return raw;
      return raw !== null && Math.abs(raw - label) < 2.5 ? raw : label;
    },
  };
})();
