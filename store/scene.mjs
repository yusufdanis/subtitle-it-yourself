// A picture for the film in the screenshots: a harbour at dusk, 1280 × 720. Drawn here, so that no
// real film has to be shown.
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + (b - a) * random();
const many = (count, make) => Array.from({ length: count }, (_, n) => make(n)).join('');

const HORIZON = 430;

const stars = many(90, () => {
  const y = between(0, 250);
  return `<circle cx="${between(0, 1280).toFixed(1)}" cy="${y.toFixed(1)}" r="${between(0.5, 1.4).toFixed(2)}" fill="#fff" opacity="${(between(0.25, 0.9) * (1 - y / 300)).toFixed(2)}"/>`;
});

const glints = many(150, () => {
  const deep = random() ** 1.4;
  const y = HORIZON + 5 + deep * 280;
  const width = 10 + deep * 90;
  const x = 395 + between(-1, 1) * (40 + deep * 190);
  return `<rect x="${(x - width / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${(1 + deep * 3.2).toFixed(1)}" rx="1.5" fill="#ffd9a0" opacity="${between(0.12, 0.6).toFixed(2)}"/>`;
});

const waves = many(70, () => {
  const deep = random();
  const y = HORIZON + 8 + deep * 285;
  const width = 40 + deep * 180;
  return `<rect x="${between(-60, 1280).toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${(0.8 + deep * 2).toFixed(1)}" rx="1" fill="${random() > 0.5 ? '#7d6a9c' : '#1b2046'}" opacity="${between(0.12, 0.4).toFixed(2)}"/>`;
});

const lampLight = many(26, () => {
  const deep = random();
  const width = 8 + deep * 60;
  return `<rect x="${(968 + between(-1, 1) * (8 + deep * 34) - width / 2).toFixed(1)}" y="${(HORIZON + 78 + deep * 200).toFixed(1)}" width="${width.toFixed(1)}" height="${(1 + deep * 2.4).toFixed(1)}" rx="1.4" fill="#fff0b8" opacity="${between(0.15, 0.5).toFixed(2)}"/>`;
});

export const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#121736"/><stop offset="0.35" stop-color="#33305f"/><stop offset="0.62" stop-color="#7d4a78"/>
      <stop offset="0.82" stop-color="#d9786a"/><stop offset="1" stop-color="#ffc27a"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b8687a"/><stop offset="0.12" stop-color="#6a4a78"/><stop offset="0.45" stop-color="#2b2c58"/><stop offset="1" stop-color="#0c1030"/>
    </linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#fff1c9" stop-opacity="0.95"/><stop offset="0.25" stop-color="#ffc98a" stop-opacity="0.55"/><stop offset="1" stop-color="#ff9a6a" stop-opacity="0"/></radialGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#fffbe0"/><stop offset="0.2" stop-color="#ffe9a0" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
    <linearGradient id="beamLeft" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff3c0" stop-opacity="0.6"/><stop offset="1" stop-color="#fff3c0" stop-opacity="0"/></linearGradient>
    <linearGradient id="beamRight" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3c0" stop-opacity="0.45"/><stop offset="1" stop-color="#fff3c0" stop-opacity="0"/></linearGradient>
    <linearGradient id="tower" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0cdb4"/><stop offset="0.45" stop-color="#a88fa6"/><stop offset="1" stop-color="#4a4470"/></linearGradient>
    <linearGradient id="band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d0604e"/><stop offset="1" stop-color="#5b2c4c"/></linearGradient>
  </defs>

  <rect width="1280" height="${HORIZON + 2}" fill="url(#sky)"/>
  ${stars}
  <g fill="#f7b08a" opacity="0.28">
    <ellipse cx="250" cy="300" rx="260" ry="9"/><ellipse cx="420" cy="322" rx="330" ry="7"/><ellipse cx="820" cy="282" rx="230" ry="7"/><ellipse cx="1080" cy="332" rx="300" ry="8"/>
  </g>
  <circle cx="395" cy="${HORIZON - 14}" r="210" fill="url(#glow)"/>
  <circle cx="395" cy="${HORIZON - 14}" r="34" fill="#fff3d2"/>

  <path d="M0 ${HORIZON} V372 C90 340 160 362 230 384 C300 402 330 414 380 ${HORIZON} Z" fill="#5a3b68"/>
  <path d="M560 ${HORIZON} C640 408 700 398 770 378 C860 352 960 330 1060 356 C1140 376 1210 350 1280 330 V${HORIZON} Z" fill="#4c3562"/>
  <path d="M760 ${HORIZON} C840 414 930 404 1010 396 C1110 386 1190 404 1280 392 V${HORIZON} Z" fill="#33284f"/>

  <rect y="${HORIZON}" width="1280" height="290" fill="url(#sea)"/>
  ${waves}
  ${glints}

  <path d="M962 214 L0 96 V196 Z" fill="url(#beamLeft)"/>
  <path d="M974 214 L1280 176 V262 Z" fill="url(#beamRight)"/>
  <path d="M838 512 C850 484 880 474 900 462 C922 446 940 440 968 440 C1000 440 1016 450 1036 464 C1062 480 1092 486 1108 512 Z" fill="#191735"/>
  <path d="M872 512 C892 494 912 492 930 478 C946 466 962 470 972 484 C984 500 1010 494 1030 512 Z" fill="#26224a"/>
  <path d="M946 448 L954 238 H982 L990 448 Z" fill="url(#tower)"/>
  <path d="M951.5 304 H984.5 L985.8 338 H950.2 Z M948.8 374 H987.2 L988.5 408 H947.5 Z" fill="url(#band)"/>
  <rect x="948" y="232" width="40" height="7" rx="2" fill="#1d1a3a"/>
  <rect x="955" y="202" width="26" height="30" fill="#fff6cf"/>
  <path d="M955 202 V232 M963.6 202 V232 M972.4 202 V232 M981 202 V232" stroke="#1d1a3a" stroke-width="2"/>
  <path d="M951 203 L968 184 L985 203 Z" fill="#1d1a3a"/>
  <rect x="966.7" y="174" width="2.6" height="12" fill="#1d1a3a"/>
  <circle cx="968" cy="217" r="78" fill="url(#lamp)"/>
  <rect x="962" y="420" width="12" height="22" rx="5" fill="#1d1a3a"/>
  <path d="M1000 446 V424 L1018 412 L1036 424 V452 Z" fill="#1d1a3a"/><rect x="1012" y="428" width="9" height="9" fill="#ffd98a"/>
  ${lampLight}

  <g fill="#17152f">
    <path d="M556 474 C580 482 640 482 664 472 L652 490 C626 495 592 495 570 490 Z"/>
    <rect x="606" y="384" width="3" height="92"/>
    <path d="M611 390 C644 416 652 444 654 466 H611 Z" fill="#2a2349"/>
    <path d="M604 398 C584 424 574 446 570 464 H604 Z" fill="#221d40"/>
  </g>
  <circle cx="566" cy="467" r="3" fill="#ffe2a0"/><circle cx="566" cy="467" r="16" fill="url(#lamp)" opacity="0.6"/>

  <path d="M0 624 L330 600 L352 606 L352 616 L0 660 Z" fill="#141230"/>
  <path d="M0 624 L330 600 L352 606 L20 634 L0 638 Z" fill="#2b2446"/>
  <g fill="#0f0e26"><rect x="44" y="628" width="12" height="92"/><rect x="132" y="622" width="11" height="90"/><rect x="214" y="616" width="10" height="70"/><rect x="286" y="608" width="9" height="56"/><rect x="336" y="604" width="8" height="42"/></g>

  <g fill="#0d0c22">
    <circle cx="270" cy="506" r="10.5"/>
    <path d="M258 501 C258 490 282 490 282 501 L285 503 H255 Z"/>
    <path d="M254 604 C252 572 253 542 257 526 C260 517 280 517 283 526 C288 544 289 574 286 603 L277 603 L271 566 L265 604 Z"/>
    <path d="M282 528 C292 540 297 556 297 570 L291 571 C288 558 283 548 278 542 Z"/>
    <path d="M292 568 H299 V582 H292 Z" fill="#ffe2a0"/>
  </g>
  <circle cx="295.500" cy="575" r="24" fill="url(#lamp)" opacity="0.7"/>
</svg>`;
