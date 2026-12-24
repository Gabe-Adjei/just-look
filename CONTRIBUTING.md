# Working on Just Look

A guide for anyone changing the code or the words. Start with the [README](README.md) for running and publishing the site.

## The rules that matter most

1. **Nothing leaves the page.** No analytics, cookies, accounts, storage or network requests. What someone types lives in memory only and is gone on reload. The Content Security Policy in `vite.config.ts` enforces this; don't loosen it.
2. **Bible text is never typed from memory.** Every verse is copied word for word from the World English Bible at [ebible.org/eng-web](https://ebible.org/eng-web/). If you can't get the exact text, leave a clear `TODO` with the reference instead of guessing.
3. **Crisis phrases are checked first.** `respond()` in `src/lib/feelings.ts` looks for crisis phrases before any feeling, so someone who types "I want to die" always sees the crisis message. Keep that order.
4. **Every animation has a still version.** When `prefers-reduced-motion` is on, scenes hold still and fades are instant. Check both whenever you add motion.
5. **It must work on a phone.** Check every change at phone width (about 390 px) as well as on a desktop.
6. **No decoration for its own sake.** No navbar, cards, logos, or crosses as decoration. Words sit on the scene.

## Where things live

```
src/
  main.tsx            entry point: fonts, styles, mount
  App.tsx             the shell: which scene shows, fades, browser history, announcements
  state.ts            the state machine: scenes, the default order, and "back" for each screen
  content.json        every word on the site (see "Changing the words" below)
  content.ts          gives content.json a type, so a missing key fails the build
  memory.ts           the painted sky and the sun's height, kept in memory for later scenes

  scenes/             one file per screen
    Question.tsx        1  "Who is God?"
    Pause.tsx           2  their answer, echoed, then stillness
    Sky.tsx             3  paint the sky
    Tree.tsx            4  the tree through the seasons
    Sunrise.tsx         5  hold to bring the sun up (also "Sit with the sunrise")
    QuestionAgain.tsx   6  the question again
    Home.tsx            7  where the journey ends and later visits start
    GodIs.tsx              "God is...": one trait at a time, with its verse
    HardTime.tsx           the struggling hub (Help); Feeling, FeelingVerse, FeelingPeople,
                           Stories and Week are the screens inside it
    Verses.tsx             the favorite-verse wall
    Wall.tsx               the answer wall (in the journey, and on its own from Home)

  components/         pieces shared by scenes (top bar, back link, skip button, backdrops, TreeArt)
  hooks/              useReducedMotion, useIdleHint (shows a hint after a still moment)

  lib/                plain TypeScript, no React: drawing and logic
    skyPainter.ts       the painted sky (canvas)
    sunrise.ts          the lake sunrise (canvas)
    tree.ts             builds the tree's shape
    treeScenery.ts      the forest, grass, falling leaves and wind around it
    camera.ts           the slow drifting camera that gives scenes depth
    twinkle.ts          how every star twinkles
    noise.ts, random.ts noise and a seeded random, for textures and shapes
    feelings.ts         matches typed words to a feeling; verses, people and week for it
    week.ts             the #week/<plan>/<day> bookmark address

  styles.css          loads the files in styles/, in order
  styles/             one stylesheet per part of the site (base.css has the tokens)
```

## How a visit flows

`state.ts` holds one scene at a time. The journey runs in a fixed order (Question → Pause → Wall → Sky → Tree → Sunrise → QuestionAgain → Home), each scene calling `onDone` to move on. A first visit starts at Question; later visits start at Home. From Home, a person goes to "God is", Help (the hard-time area), "Sit with the sunrise", either wall, or the journey again. The top bar reaches Home, the journey, Help and the verse wall from anywhere.

Scenes never talk to each other. Each receives callbacks from `App.tsx` (`onDone`, `onBack`, `onFeeling` and so on) and calls them. To change where a button goes, change the callback in `App.tsx`. To change where "back" goes, change `parentOf()` in `state.ts`.

Home and every screen after it get a browser history entry, so the phone's back button steps back one screen. The opening sequence never adds entries, so back can't land in the middle of a timed scene.

## Changing the words

All copy is in `src/content.json`. The type check catches a missing or misspelled key.

### Add a feeling

Add an entry to `hardTime.feelings.list`:

| field | what it is |
|---|---|
| `name` | short id, such as `"lonely"`. Used by stories and history. |
| `label` | the chip text, such as `"God feels far away"` |
| `group` | `"faith"` (where they are with God) or `"life"` (what they're carrying) |
| `words` | phrases that match it when typed. Whole words, lower case; include common spellings without apostrophes. |
| `reference`, `text` | the verse (copied from the World English Bible) |
| `explanation` | one or two plain lines on why this verse |
| `chapter`, `chapterUrl` | the chapter to read, on ebible.org |
| `encouragement` | a few lines shown on the feeling's screen |
| `plan` | the `id` of its reading week |
| `continues` | `true` if the verse ends mid-sentence (shows a soft "…") |

Then add the feeling's `name` to the `feelings` list of any stories that fit (the first name in a story's list is its main feeling).

### Add a reading week

Add an entry to `plans.list` with `id`, `name`, `blurb`, `group`, and exactly seven `days`. Each day needs `title`, `reading` (such as "Psalm 23"), `url`, `reference`, `text` (the key verse, copied exactly), `thought`, and `question`.

### Add a Bible story

Add an entry to `hardTime.stories.list` with `id`, `person`, `title`, `feelings` (main feeling first), `story` (a few plain lines), `reference`, `text`, `passage` and `url`.

### Copying a verse

Open the chapter at `https://ebible.org/eng-web/<BOOK><CHAPTER>.htm` (Psalms use three digits, such as `PSA023.htm`). Copy the verse exactly, including its punctuation. If it ends mid-sentence, set `"continues": true`.

## Animation and drawing

- **Two kinds of drawing.** The sky and sunrise are canvases redrawn every frame by a class in `lib/`. The tree is SVG, built once and moved by CSS and a small loop in `Tree.tsx`.
- **Keep it smooth.** Move things with `transform`, `translate` or `opacity`, which the browser can do without redrawing. In canvas code, avoid reading pixels back (`getImageData`) inside the frame loop, and avoid drawing a canvas onto itself many times per frame; copy once to an offscreen canvas instead (see the lake in `sunrise.ts`).
- **Depth.** `camera.ts` drifts slowly. Each layer moves by its depth: far things barely, near things most. The horizon never moves.
- **Real motion is never a metronome.** Wind, twinkling and ripples are sums of slow, unrelated waves, so they never visibly repeat or stop dead.
- **Reduced motion.** Every loop checks `useReducedMotion()`, and every CSS animation has a fallback in an `@media (prefers-reduced-motion: reduce)` block next to it.

## Testing shortcuts

On the dev server (`npm run dev`), add these to the address to open a scene directly. They are stripped from the production build. The full list is in the README.

- `?scene=tree&season=3`
- `?scene=sit&sun=0.6`
- `?scene=feeling&feeling=lonely`
- `#week/anxious/3`

## Before you commit

```
npx tsc -b       # type check
npm run lint     # lint
npm run build    # production build
```

Then check the screens you changed on a phone-width window, with the keyboard only (Tab, Enter, Escape, arrows), and with reduced motion turned on in your system settings.

## Code style

- Comment the why, in plain words: what a piece is for, and anything a newcomer would trip over. The code shows the how.
- Every file starts with a short comment saying what it is and where it fits.
- Keep words in `content.json`, never in components.
- Keep `lib/` free of React, so the drawing can be read and tested on its own.
