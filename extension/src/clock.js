// Film time. The video element's own clock usually is film time, but a site can put an opening clip or
// ads into the same video, and then that clock runs ahead by their length. The site's seek bar shows
// film time, so whenever it is on screen it corrects us.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  SIY.newClock = () => {
    let shift = 0; // the video's clock minus film time
    let votes = [];
    let last = null; // the seek bar's place at the last look, and since when it has been there
    let since = 0;
    let stale = null; // its place before the last jump, which it may go on showing for a moment
    let seen = null; // the video's clock at the last look, and when that was
    let looked = 0;
    let film = 0; // film time at the last look outside an ad
    let from = null; // film time where playing went on after the last jump
    let ad = null;

    // The seek bar follows the video with a small lag; that is not a shift.
    const set = (value) => {
      shift = Math.abs(value) < 0.4 ? 0 : value;
    };

    return {
      film: (video) => video.currentTime - shift,

      // bar: the seek bar's place, 0 to 1, or null while it can't be read. length: of the film, in seconds.
      tick({ video, bar, length, ad: adShowing, dragging, now }) {
        // A jump can be over before anybody sees the video seeking, but its clock tells.
        const played = video.paused ? 0 : ((now - looked) / 1000) * video.playbackRate;
        const jump = video.seeking || (seen !== null && Math.abs(video.currentTime - seen - played) > 0.5);
        [seen, looked] = [video.currentTime, now];
        if (jump) {
          from = null;
          stale = last ?? stale;
        }

        if (adShowing) {
          ad ??= { film, jumped: from === null || film - from < 2 };
          votes = [];
          last = null;
          return;
        }
        if (ad) {
          // The film goes on where it stopped, so whatever the video's clock gained is the ad.
          // (After a jump it goes on somewhere else; then only the seek bar can tell.)
          if (!ad.jumped) set(video.currentTime - ad.film);
          ad = null;
        }
        film = video.currentTime - shift;
        if (!video.seeking) from ??= film;

        if (bar === null || !length || dragging || jump || video.readyState < 2) {
          votes = [];
          last = null;
          return;
        }
        if (bar === stale) return;
        stale = null;
        const first = last === null;
        const moved = bar !== last;
        if (moved) [last, since] = [bar, now];
        // A moving bar is exact at the moment it moves, a paused one once it has settled.
        if (first || !(moved || (video.paused && now - since > 500))) return;
        votes = [...votes, video.currentTime - bar * length].slice(-3);
        if (votes.length < 3) return;
        const [low, middle, high] = [...votes].sort((a, b) => a - b);
        if (high - low < 0.4) set(middle);
      },
    };
  };
})();
