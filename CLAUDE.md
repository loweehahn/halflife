# Halflife

A caffeine tracker: log drinks, see how much caffeine is still in your system.
Live at https://loweehahn.github.io/halflife/ (GitHub Pages, served from `main`).

## Stack

- Hand-written `index.html` (markup), `css/styles.css` and plain scripts in `js/`.
  No framework, no dependencies, no build step, no tests.
- JavaScript is ES5 style (`var`, `function`, string-built HTML). Keep to that style.
  Always pass user text through `esc()`.
- The scripts are not modules: they share one global scope and load in this order, so
  code that runs at load time may only use files before it:
  `core.js` (constants, helpers, storage, caffeine model), `beaker.js`, `tilt.js`,
  `history.js` (history list, swipe, edit), `chart.js`, `app.js` (render, tabs, logging,
  `init`).
- Other files: `manifest.webmanifest`, icons and logos, `brand.html` (brand guide).
  There is no service worker.
- The `<script type="module">` at the end of `index.html` is a minified helper that keeps
  form values across hot reloads (`self.claude.hot`). It is not app logic; leave it alone.

## Layout

Four tabs (`TABS`), selected by URL hash: `now`, `chart`, `history`, `sleep` (labelled
Settings). Panels are `#panel-<name>`. iOS-style design with light and dark themes through
CSS variables in `:root`. The phone breakpoint is `max-width:420px`.

## Data

- `localStorage` key `halflife.v1`: `{entries:[{id,t,mg,name}], settings:{hl,bed,thr,lim,tilt}}`.
  `t` is epoch milliseconds. It stays on the device only; there is no server or export.
- Defaults (`DEF`): half-life 5 h, bedtime 23:00, sleep threshold 50 mg, daily limit 400 mg.
- **Retention: `save()` permanently deletes entries older than 7 days.** It runs on load
  and on every change. History, the date picker and the chart all assume this 7-day window.
- Drink presets are in `DRINKS`.

## Caffeine model

- `levelAt(t)` sums every dose with exponential decay by half-life. `RAMP=0`, so a drink
  counts in full as soon as it is logged.
- `nextBed`, `clearTime` and `latestCup` derive the facts on the Now tab.

## Main functions

| Function | Job |
|---|---|
| `init` | wires events, then `render()` every 30 s |
| `render` | Now tab, chart, history log and 24 h total |
| `add`, `pickTime`, `syncWhen` | log a drink, with the date and time fields |
| `drawLog`, `editRow`, `removeEntry`, `initSwipe` | history list: edit, swipe to delete, undo |
| `drawChart`, `redrawChart`, `onChartScroll` | SVG chart |
| `updateBeaker`, `pour`, `liquidStep`, `triggerSpill` | beaker animation and phone tilt |

## Behaviour to keep

- The date and time fields always show a value, because iPhone Safari draws empty ones as
  blank pills. A time later than now with no date picked means yesterday. A future date and
  time is rejected.
- The chart is drawn in real pixels (not scaled by `viewBox`), with a fixed y-axis overlay
  and a horizontally scrolling plot. It cannot measure itself while its tab is hidden, so
  `showTab` redraws it. `viewT` keeps the scroll position across redraws (null = latest).
- iPhone Safari only grants motion access (tilt) after a tap.
- Respect `prefers-reduced-motion`.

## Testing

Open `index.html` directly in a browser. Seed data by writing `halflife.v1` to
`localStorage` and reloading; clear it afterwards. Check phone width (375 px) and desktop.

## Releasing

Pushing to `main` publishes the site. The repo and site are public, so never commit secrets
or personal data. If `git push` returns 403, the active `gh` account is not the repo
owner's; ask before using another signed-in account.
