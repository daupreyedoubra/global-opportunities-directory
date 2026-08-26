# Atlas

Learn the flags and capitals of Africa. An offline-first PWA — no backend,
no auth, no accounts. V1 covers Africa, flags and capitals, and nothing else.

## The loop

Pick a region, study five countries, then quiz them until each is right twice
running. Wrong answers reset the streak, which is what puts them back in the
queue. That is the whole algorithm — no intervals, no ease factors.

Per country, per question type, Atlas remembers
`{seen, correct, consecutiveCorrect, lastSeen}`. An item is *learned* at
`consecutiveCorrect >= 2` and drops to zero on a miss. The review queue is
every item under 2, sorted by `lastSeen` ascending.

## Screens

| Route | What it is |
|---|---|
| `/` | Regions with "x of y learned", a Review button with the queue count, and links to Africa 60 and Stats |
| `/learn/[region]` | The loop. Also runs `/learn/review` for the queue across all of Africa, and `?ids=a,b,c` to review a named set |
| `/speed` | Africa 60 — sixty seconds, flags only. End card with score, accuracy, best streak and the countries missed |
| `/stats` | Learned count, accuracy by question type, best Africa 60 |

## Layout

```
data/africa.json     54 countries: id, name, capital, region, flagCode
lib/                 all business logic, as pure functions
  types.ts           shared types, regions, question types
  countries.ts       typed access to africa.json
  random.ts          seeded RNG — every quiz behaviour is reproducible
  quiz.ts            question generation and distractor selection
  memory.ts          the memory model and the review queue
  session.ts         the learn loop
  speed.ts           the Africa 60 run
  storage.ts         IndexedDB via idb-keyval, with input sanitising
app/                 screens — rendering and timers only
components/          Flag, QuizOption, progress provider, SW registration
scripts/
  validate-data.ts   fails loudly on bad data; capitals needing manual
                     verification are documented at the top
  build-sw.ts        generates out/sw.js from the exported files
```

Business logic never lives in a component. Anything worth testing is a pure
function in `lib/`.

## Commands

```bash
npm run dev       # development server
npm run build     # static export to out/, then generate out/sw.js
npm run validate  # check data/africa.json
npm test          # unit tests
npm run lint
```

`npm run build` produces a fully static `out/` — deploy it to any static
host. The service worker is generated *after* the export, with a precache
list read from the emitted files, so nothing gets left out.

Deploying on Vercel: set the project's **root directory** to `atlas`. The
repository root holds an unrelated site.

## Offline

The service worker precaches every exported file — pages, RSC payloads, JS,
CSS, manifest, icons — under a cache named for a hash of that build, so a new
build replaces the old cache rather than layering on it.

Flags load from `https://flagcdn.com/{code}.svg` and are cached separately,
cache-first, in a cache that survives version bumps. After one online visit to
a screen, its flags work offline. A flag that cannot load falls back to a box
showing the country code rather than a broken image.

## Data

54 countries — the UN member states of Africa. Western Sahara is deliberately
excluded to hold that count; see the comment block at the top of
`scripts/validate-data.ts`, which also lists the capitals that need manual
verification (Côte d'Ivoire, Benin, Tanzania, Burundi, South Africa, Eswatini,
and the two Congos).
