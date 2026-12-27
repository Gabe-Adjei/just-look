# Working on Just Look

A guide for anyone changing the code or the words. Start with the [README](README.md) for running, checking and publishing the site.

## The rules that matter most

1. **Nothing leaves the page unless someone chooses to share.** No analytics, tracking or accounts. What someone types stays in memory and is gone on reload. The only things that leave are an answer or verse a visitor chooses to share on a wall. The browser saves only the theme choice and the key for a visitor's own posts. The Content Security Policy in `vite.config.ts` enforces this; don't loosen it.
2. **Bible text is never typed from memory.** Every verse is copied word for word from the World English Bible at [ebible.org/eng-web](https://ebible.org/eng-web/). If you can't get the exact text, leave a clear `TODO` with the reference instead of guessing.
3. **Crisis phrases are checked first.** `respond()` in `src/lib/data/feelings.ts` looks for crisis phrases before any feeling, so someone who types "I want to die" always sees the crisis message. Keep that order.
4. **Every animation has a still version.** When `prefers-reduced-motion` is on, scenes hold still and fades are instant. Check both whenever you add motion.
5. **It must work on a phone.** Check every change at phone width (about 390 px) as well as on a desktop.
6. **Words sit on the scene.** No cards, logos or crosses as decoration.

## Where things live

Files are grouped by the part of the site they belong to. A piece used by only one area lives in that area's folder; only pieces shared across areas live in `components/` and `hooks/`.

```
src/
  main.tsx              entry point: fonts, styles, mount
  App.tsx               the shell: which screen shows, fades, browser history, announcements
  state.ts              the state machine: screens, the journey's order, and "back" for each screen
  content.json          every word on the site (see "Changing the words")
  content.ts            gives content.json a type, so a missing key fails the build
  memory.ts             the painted sky and the sun's height, kept in memory for later screens

  scenes/
    journey/            "Begin Journey", in order
      Question.tsx        1  "Who is God?"
      Pause.tsx           2  their answer, echoed, then stillness
      Wall.tsx            3  what others have said (also opened on its own)
      Sky.tsx             4  paint the sky
      Tree.tsx            5  the tree through the seasons (TreeArt.tsx draws it)
      Sunrise.tsx         6  hold to bring the sun up (also "Sit with the sunrise")
      QuestionAgain.tsx   7  the question again
      useAnswerField.ts      the answer box shared by both questions
    home/               Home and its burning-tree artwork
    help/               the hard-time area: HardTime (the hub), Feeling, FeelingVerse,
                        FeelingPeople, Stories, Week, and the pieces only they use
    scripture/          GodIs ("God is...", one trait at a time) and Verses (the favorite-verse wall)

  components/           pieces shared across areas: the header (SiteNav), the opening
                        (BeforeCreation), the star field (Ambient), CrisisHelp, SkipButton, TouchGate
  hooks/                useReducedMotion, useIdleHint, usePalette and others shared across areas

  lib/                  plain TypeScript, no React
    art/                the drawing
      skyPainter.ts       the painted sky (canvas)
      sunrise.ts          the lake sunrise (canvas)
      tree.ts             the tree's shape; treeScenery.ts the forest, grass and wind around it
      homeFire.ts         the flames on Home
      creation.ts         the opening's light and stars; creationPlayback.ts its clock and sound
      camera.ts           the slow drifting camera that gives scenes depth
      twinkle.ts, noise.ts, random.ts   star twinkle, noise and a seeded random
    data/               words, verses and the database
      db.ts               the only code that talks to the database (the walls)
      key.ts              the browser key that lets a visitor change their own posts
      feelings.ts         matches typed words to a feeling; its verses, people and week
      week.ts             the #week/<plan>/<day> bookmark address
      bible/              the whole World English Bible, and verse lookup (generated; see README)
    focus.ts, scatter.ts  moving focus to a new screen; scattering words like stars

  styles.css            loads every file in styles/, in order
  styles/               one stylesheet per part of the site
```

## How a visit flows

`state.ts` holds one screen at a time. Every visit starts at Home, except a bookmarked reading week (`#week/...`), which opens that day.

- **Begin Journey** runs a fixed order: Question, Pause, Wall, Sky, Tree, Sunrise, QuestionAgain, then back to Home. Each screen calls `onDone` to move on.
- **The header** (`components/SiteNav.tsx`) is the same everywhere, including the journey. **Explore** reaches the journey, the hard-time area, "Sit with the sunrise" and the answer wall; **Learn** reaches "God is", the verse wall, the stories and the reading weeks; **About** says what the site is. On a phone they sit behind one menu button.
- **Screens never talk to each other.** Each receives callbacks from `App.tsx` (`onDone`, `onBack`, `onFeeling` and so on) and calls them. To change where a button goes, change the callback in `App.tsx`. To change where "back" goes, change `parentOf()` in `state.ts`.
- **Back button.** Home and every screen reached from it get a browser history entry, so the phone's back button steps back one screen. The journey never adds entries, so back can't land in the middle of a timed scene.

### The opening (Before Creation)

- `components/BeforeCreation.tsx` controls which parts of the first question and its opening are visible. The first question supports autoplay, skip and replay. The second question goes straight to the star field.
- `lib/art/creationPlayback.ts` owns canvas sizing, playback time, the animation loop and audio. It pauses offscreen and reuses the same artwork across replays.
- `lib/art/creation.ts` draws the light and stars. Edit `CROSSING` and `INTRO_SECONDS` there to change the timing; the clouds follow the same clock. If you change the length, match `src/assets/first-light.wav`.
- `components/BeforeCreation.css` styles the cloud layers, readability and playback buttons. The cloud textures and soundtrack ship in `src/assets`.

### The hard-time area

The site is for people who don't believe, or whose faith has gone dry. The hub (`scenes/help/HardTime.tsx`) asks where someone is with God (far away, not sure He's real, unanswered prayers, dry, curious, angry at God, too far gone, wanting to start again). Everyday feelings such as anxious, lonely or grieving sit below as a smaller second group. Someone can also type how they feel.

Choosing a feeling opens its screen, with three paths: a verse for right now, people from the Bible who've been through it, and a week of readings (`Week.tsx`, one day at a time). Feelings are asked in this one place only; everything else follows from it. Only crisis phrases bring up help numbers (`components/CrisisHelp.tsx`).

## Changing the words

All copy is in `src/content.json`. The type check catches a missing or misspelled key. If you change the wording of a screen, check that it still fits on a phone.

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

Open the chapter at `https://ebible.org/eng-web/<BOOK><CHAPTER>.htm` (Psalms use three digits, such as `PSA023.htm`). Copy the verse exactly, including its punctuation. If it ends mid-sentence, set `"continues": true`. Each verse's `chapterUrl` points to that chapter on the same site.

## Animation and drawing

- **Two kinds of drawing.** The sky and sunrise are canvases redrawn every frame by a class in `lib/art/`. The tree is SVG, built once and moved by CSS and one small loop in `Tree.tsx`.
- **Keep it smooth.** Move things with `transform`, `translate` or `opacity`, which the browser can do without redrawing. Don't animate thousands of shapes one by one: the tree's leaves fall a whole layer at a time for this reason. In canvas code, avoid reading pixels back (`getImageData`) inside the frame loop, and avoid drawing a canvas onto itself many times per frame; copy once to an offscreen canvas instead (see the lake in `sunrise.ts`).
- **Depth.** `camera.ts` drifts slowly. Each layer moves by its depth: far things barely, near things most. The horizon never moves.
- **Real motion is never a metronome.** Wind, twinkling and ripples are sums of slow, unrelated waves, so they never visibly repeat or stop dead.
- **Reduced motion.** Every loop checks `useReducedMotion()`, and every CSS animation has a fallback in an `@media (prefers-reduced-motion: reduce)` block next to it.

## Styles

`src/styles.css` loads the files in `styles/` in a fixed order, and later files can override earlier ones. Add styles to the file for the screen they belong to.

- `base.css` holds the shared tokens (colours, timings, easing) and the base layout of every screen.
- `palette.css` is the light and dark theme used by the header, Home and the reading screens. The interactive scenes keep their own colours.
- `refinements.css` holds type tweaks that apply across screens, and Windows high-contrast support.
- `depth.css` and `scatter.css` hold the shared depth effects and the star-like scatter of the walls.

## Before you commit

```
npm run check    # lint, tests, type check and production build
```

Then check the screens you changed on a phone-width window, with the keyboard only (Tab, Enter, Escape, arrows), and with reduced motion turned on in your system settings. The dev-only shortcuts in the README open any screen directly.

## Code style

- Comment the why, in plain words: what a piece is for, and anything a newcomer would trip over. The code shows the how.
- Every file starts with a short comment saying what it is and where it fits.
- Keep words in `content.json`, never in components.
- Keep `lib/` free of React, so the drawing and data can be read and tested on their own.
- Put a new file in the folder of the area it belongs to. Move it to `components/`, `hooks/` or `lib/` only once a second area needs it.
