// The look of everything drawn over the player. It lives in its own shadow root, so it can't clash
// with the site's styles. Sizes follow the player's: 1cqh is 1 % of its height.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  SIY.FONTS = {
    sans: ['Sans', '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif'],
    wide: ['Wide', 'Verdana, Geneva, "DejaVu Sans", sans-serif'],
    serif: ['Serif', 'Georgia, "Times New Roman", "DejaVu Serif", serif'],
    mono: ['Typewriter', 'Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace'],
  };

  // name, outline width, shadow
  SIY.EDGES = {
    outline: ['Outline', '0.13em', '0 0.04em 0.14em rgba(0, 0, 0, 0.55)'],
    shadow: ['Shadow', '0', '0 0.05em 0.08em rgba(0, 0, 0, 0.95), 0 0 0.35em rgba(0, 0, 0, 0.75)'],
    none: ['None', '0', 'none'],
  };

  SIY.CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }

.stage {
  position: absolute; inset: 0; container-type: size; overflow: hidden; pointer-events: none;
  color: #f1f1f1; font: 400 16px/1.4 system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}

/* the subtitles */
.cues {
  position: absolute; left: 6cqw; right: 6cqw; text-align: center; white-space: pre-wrap;
  font-family: var(--font); font-weight: var(--weight); line-height: 1.28; color: var(--color);
  font-size: calc(var(--size) * 0.047 * min(1cqh, 0.5625cqw));
  -webkit-text-stroke: var(--stroke) #000; paint-order: stroke fill; stroke-linejoin: round; text-shadow: var(--shadow);
}
.bottom { bottom: max(calc(5cqh + var(--height) * 0.8cqh), var(--lift, 0px)); transition: bottom 0.18s ease-out; }
.top { top: max(5cqh, var(--clear, 0px)); transition: top 0.18s ease-out; }
.second { font-size: 0.78em; color: var(--color2); margin-top: 0.22em; }
.line { padding: 0.06em 0.34em 0.1em; background: rgba(0, 0, 0, var(--box)); -webkit-box-decoration-break: clone; box-decoration-break: clone; border-radius: 0.14em; }

/* the button beside the site's own, or in the corner if those can't be found */
.open {
  position: absolute; top: 24px; right: 24px; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%;
  background: none; color: #fff; opacity: calc(0.85 * var(--fade, 1)); cursor: pointer; pointer-events: auto;
}
.open:hover, .open[aria-expanded="true"] { opacity: 1; background: rgba(0, 5, 13, 0.7); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.3); }
.open svg { width: 47%; height: 47%; }
.open.off:not(:hover, [aria-expanded="true"]) { opacity: calc(0.5 * var(--fade, 1)); }

.toast {
  position: absolute; top: 11cqh; left: 50%; transform: translateX(-50%); max-width: 70cqw;
  padding: 0.55em 1.1em; border-radius: 2em; background: rgba(0, 5, 13, 0.92); font-size: clamp(14px, 1.15cqw, 22px);
  text-align: center; opacity: 0; transition: opacity 0.2s;
}
.toast.on { opacity: 1; }

.drop {
  position: absolute; inset: 2.5cqh; display: grid; place-items: center; border: 3px dashed #1f8bff; border-radius: 18px;
  background: rgba(0, 5, 13, 0.75); font-size: clamp(18px, 2cqw, 34px); font-weight: 500;
}

/* the settings panel */
.panel {
  position: absolute; top: var(--under, 80px); right: 2cqw; display: flex; flex-direction: column;
  width: 24.5em; max-width: 92cqw; max-height: calc(100cqh - var(--under, 80px) - 16px);
  border-radius: 18px; background: rgba(0, 5, 13, 0.96); pointer-events: auto; cursor: default; overflow: hidden;
  font-size: clamp(13px, 0.92cqw, 18px); box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
}
.page { display: contents; }
.scroll { overflow-y: auto; overscroll-behavior: contain; padding: 0 1.2em 0.4em; scrollbar-width: thin; scrollbar-color: #4a5160 transparent; }
.head { display: flex; align-items: center; gap: 0.7em; padding: 0.9em 0.9em 0.8em 1.2em; }
.head h2 { flex: 1; min-width: 0; margin: 0; font-size: 1.15em; font-weight: 500; letter-spacing: 0.02em; }
.film { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #a7adb8; font-size: 0.78em; font-weight: 400; letter-spacing: 0; }
section { padding: 0.75em 0; border-top: 1px solid rgba(255, 255, 255, 0.16); }
.row { display: flex; align-items: center; justify-content: space-between; gap: 1em; min-height: 2.35em; }
.row > .name { flex: none; }
.hint { margin: 0.5em 0 0.35em; color: #a7adb8; font-size: 0.86em; }
.hint:empty { display: none; }

button, select, input { font: inherit; color: inherit; }
.act, .step, select {
  height: 2.1em; border: 1px solid rgba(255, 255, 255, 0.28); border-radius: 0.5em; background: rgba(255, 255, 255, 0.07); cursor: pointer;
}
.act { padding: 0 0.9em; }
.act:hover, .step:hover, select:hover { background: rgba(255, 255, 255, 0.16); }
.wide { width: 100%; margin-top: 0.45em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gap { margin-bottom: 0.45em; }
.main { border-color: transparent; background: #f1f1f1; color: #00050d; font-weight: 500; }
.main:hover { background: #fff; }
.plain { border-color: transparent; background: none; color: #a7adb8; }
select { min-width: 0; width: 14.5em; padding: 0 0.6em; text-overflow: ellipsis; }
option { background: #0b1220; color: #f1f1f1; }
.step { padding: 0; width: 2.75em; }
.steps { display: flex; align-items: center; gap: 0.3em; }
.steps output { width: 4.3em; text-align: center; font-variant-numeric: tabular-nums; }
.round { flex: none; display: grid; place-items: center; width: 2.1em; height: 2.1em; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
.round:hover { background: rgba(255, 255, 255, 0.16); }
.round svg { width: 1.1em; height: 1.1em; }

.switch { flex: none; position: relative; width: 2.9em; height: 1.65em; padding: 0; border: 0; border-radius: 1em; background: #4a5160; cursor: pointer; transition: background 0.15s; }
.switch::after { content: ""; position: absolute; top: 0.2em; left: 0.2em; width: 1.25em; height: 1.25em; border-radius: 50%; background: #fff; transition: left 0.15s; }
.switch[aria-checked="true"] { background: #1f8bff; }
.switch[aria-checked="true"]::after { left: 1.45em; }

.slide { display: flex; align-items: center; gap: 0.7em; }
.slide output { width: 3.1em; text-align: right; font-variant-numeric: tabular-nums; color: #a7adb8; }
input[type="range"] { width: 10.6em; margin: 0; accent-color: #1f8bff; cursor: pointer; }

.swatches { display: flex; gap: 0.45em; }
.swatches button, .swatches label { position: relative; width: 1.75em; height: 1.75em; padding: 0; border: 2px solid transparent; border-radius: 50%; background-clip: content-box; cursor: pointer; outline-offset: 1px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35); }
.swatches [aria-checked="true"], .swatches label.on { box-shadow: 0 0 0 2px #1f8bff; }
.swatches label { background: conic-gradient(#f44, #fd4, #4d6, #4df, #46f, #f4c, #f44); }
.swatches input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }

.pick { display: flex; border: 1px solid rgba(255, 255, 255, 0.28); border-radius: 0.5em; overflow: hidden; }
.pick button { height: 1.95em; padding: 0 0.85em; border: 0; background: none; cursor: pointer; }
.pick [aria-checked="true"] { background: #f1f1f1; color: #00050d; }

.keys { display: flex; flex-wrap: wrap; gap: 0.35em 1em; margin: 0.35em 0; color: #a7adb8; font-size: 0.86em; }
kbd { display: inline-block; min-width: 1.6em; padding: 0 0.35em; border: 1px solid rgba(255, 255, 255, 0.3); border-radius: 0.35em; text-align: center; font: inherit; color: #f1f1f1; }

.lines { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 0.5em 0.7em; scrollbar-width: thin; scrollbar-color: #4a5160 transparent; }
.lines button { display: grid; grid-template-columns: 4.3em 1fr; width: 100%; padding: 0.42em 0.7em; border: 0; border-radius: 0.5em; background: none; text-align: left; white-space: pre-line; cursor: pointer; }
.lines button:hover { background: rgba(255, 255, 255, 0.14); }
.lines .now { background: rgba(31, 139, 255, 0.28); }
.lines time { color: #a7adb8; font-variant-numeric: tabular-nums; }
.tell { margin: 0; padding: 0 1.2em 0.8em; color: #a7adb8; font-size: 0.9em; }

:focus-visible { outline: 2px solid #1f8bff; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;
})();
