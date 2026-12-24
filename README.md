# Just Look

A quiet, interactive site around one question: *Who is God?*

## Run it

Use Node.js 22.13+ or 24 LTS. The tests run TypeScript directly with Node's built-in test runner.

```sh
npm ci
npm run dev          # http://localhost:5173
npm run dev -- --host   # also reachable from a phone on the same Wi-Fi
```

## Check a change

`npm run check` runs lint, the regression tests, strict TypeScript checks, and the production build. Use `npm test` for the tests alone.

The tests cover navigation, bookmarks, content links and playback with simulated visibility and audio events. For visual checks, open the site on a wide screen and a phone in both orientations.

1. Watch the white light expand to all four corners. The question should appear after the stars settle, even if sound is blocked.
2. Skip, type a few words, then replay the opening. The answer should still be there. Switch tabs during playback and confirm it resumes where it paused.
3. Check reduced motion and a direct reading bookmark such as `#week/anxious/3`. Both should bypass autoplay.

## Before Creation

- [BeforeCreation.tsx](src/components/BeforeCreation.tsx) controls which parts of the question and opening are visible. The first question supports autoplay, skip and replay. The second question goes directly to the star field.
- [creationPlayback.ts](src/lib/creationPlayback.ts) owns canvas sizing, playback time, the animation loop and audio. It pauses offscreen and reuses the same artwork across replays.
- [creation.ts](src/lib/creation.ts) draws the light and stars. Edit `CROSSING` and `INTRO_SECONDS` here to change the timing. The clouds follow the same clock. Match the length of [first-light.wav](src/assets/first-light.wav) if you change the duration.
- [BeforeCreation.css](src/components/BeforeCreation.css) controls the cloud layers, readability and playback buttons. The cloud textures and soundtrack ship locally in `src/assets`.

## Build and publish

```sh
npm run build        # outputs a static site to dist/
npm run preview      # check the built version locally
```

`dist/` is plain static files with no server. You can upload it to any static host, such as Netlify, Cloudflare Pages, GitHub Pages or Vercel.

## The shared walls (database)

Visitors can choose to share their answer to "Who is God?" or a favorite verse, and everyone can read the approved ones. These live in a [Supabase](https://supabase.com) database, in two tables: `god_answers` and `favorite_verses`. [`src/lib/db.ts`](src/lib/db.ts) is the only code that talks to it.

- **Settings.** Put the project's URL and publishable key in `.env.local` (git ignores it), then restart the dev server:
  ```
  VITE_SUPABASE_URL=https://your-project.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  ```
  Both are safe in the website: the key can only do what the tables' rules allow. **Never use the `sb_secret_` key here.** On your host (Netlify, Vercel and so on), add the same two settings as environment variables before building. Without them the site builds and works, but sends nothing.
- **Where it shows.** On the first "Who is God?" question, visitors can tick "Add my answer to the wall" (off by default). After the pause, the wall screen ([`src/scenes/Wall.tsx`](src/scenes/Wall.tsx)) shows approved answers, newest first. Without a database set up, the checkbox and the wall are hidden.
- **Favorite verses.** The verse wall, "What's your favorite Bible verse?" ([`src/scenes/Verses.tsx`](src/scenes/Verses.tsx)), is its own screen, reached from Home or the top bar. It lets visitors share one, where it's found and its words, into `favorite_verses`, and shows the approved ones. There's one box: visitors type the verse the way they remember it, or where it's found. A reference is checked and corrected against the World English Bible ("jn 3 16" becomes John 3:16; "Psalm 151:1" says Psalms has 150 chapters). Words are searched across the whole Bible and the closest verses are offered to choose from ("you don't know what I'm doing now but later you'll understand" finds John 13:7). Only a real verse, in the WEB's exact words, can be shared. Each visitor has one answer and one verse, which they can change or take down (see [`supabase/SETUP-FOR-BRIAN.md`](supabase/SETUP-FOR-BRIAN.md)). If that table doesn't exist yet, [`supabase/favorite_verses.sql`](supabase/favorite_verses.sql) creates it with the same rules as `god_answers` (safe to run more than once). Without a database it's left out of Home and the top bar on the live site; the dev server still shows it.
- **Rules.** Visitors can add posts and read approved ones, nothing else. Every post starts with `approved = false` and stays hidden.
- **Approving.** In the Supabase dashboard, open **Table Editor**, choose a table, and tick `approved` on the posts you're happy to show. Delete the rest.
- **Safety.** Posts with crisis words are never sent; the person sees the help numbers instead. Posts are anonymous, with no names or emails.
- **Size.** The database library downloads only the first time a wall is used.

## The Bible text

The whole World English Bible (public domain) ships with the site in [`src/lib/bible/`](src/lib/bible/), so verses can be checked and filled in without asking another server. Each book is its own small file, downloaded only when someone looks up a verse in it. The files are generated from eBible.org's download; never edit them by hand. To update them:

1. Download https://ebible.org/Scriptures/eng-web_vpl.zip and unzip it.
2. Run `node scripts/build-bible.mjs path/to/eng-web_vpl.txt`.

## Edit the words

All text lives in [`src/content.json`](src/content.json). That includes every line, hint and button, the "God is" traits and explanations, the feelings and the words that match them, and the crisis phrases.

- If you change the wording of a scene, check that it still fits on a phone.
- Bible verses are copied word for word from the **World English Bible** (public domain), via eBible.org's files. If you swap a verse, copy the new one from https://ebible.org/eng-web/ rather than typing it from memory. Each verse's `chapterUrl` points to that chapter on the same site.
- `"continues": true` on a verse shows a soft "…" after it, for verses that end mid-sentence.

## How it's put together

For a fuller guide to working on the code (where things live, and how to add a feeling, a reading week or a story), see [CONTRIBUTING.md](CONTRIBUTING.md).

- The site shows one screen at a time:
  - **The journey**: the question, the pause, the answer wall, the sky, the tree, the sunrise, and the question again. A first visit starts here.
  - **Home** ([`src/scenes/Home.tsx`](src/scenes/Home.tsx)), where the journey ends and where later visits start. It lists every part of the site once: who the Bible says God is, help for a hard time, sitting with the sunrise, the two walls (what visitors say God is, their favorite verses), and the journey again.
  - **A top bar** ([`src/components/SiteNav.tsx`](src/components/SiteNav.tsx)) on every screen: Home · Journey · Help · Verses. The part they're in is lit.
- A first visit is remembered with one flag in `localStorage` (`just-look:visited`) so the next visit opens at Home. It says only that they've been before.
- [`src/state.ts`](src/state.ts) is a small state machine with one scene at a time, plus the answers. Everything is kept in memory only.
- [`src/scenes/`](src/scenes/) holds one component per scene.
- Home and every screen reached from it get their own browser history entry, so the phone's back button steps back one screen. The journey never adds entries, so back can't land in the middle of a timed scene.
- The site is for people who don't believe, or whose faith has gone dry. The "struggling" area opens by asking where someone is with God (far away, not sure He's real, unanswered prayers, dry, curious, angry at God, too far gone, wanting to start again). Everyday feelings such as anxious, lonely or grieving sit below as a smaller second group. Each one has a short encouragement, a verse, people from the Bible, and a 7-day plan.
- The "struggling" area is a set of short screens:
  - the hub: choosing where you are, or typing it
  - a feeling's three paths: a verse for right now, people who've been through it, a week of readings
  - all the stories

  - a feeling's week of readings, one day at a time ([`src/scenes/Week.tsx`](src/scenes/Week.tsx))

  Feelings are asked in this one place only; the verse, the people and the week all follow from it.
- [`src/lib/feelings.ts`](src/lib/feelings.ts) matches what someone types to a feeling or faith state, in the hard-time hub. It quietly checks a short list of crisis phrases first ("I want to die" and so on). Only those bring up help numbers; they appear nowhere else on the site.
- [`src/lib/`](src/lib/) holds the drawing:
  - `skyPainter.ts` is the painted sky (canvas).
  - `tree.ts` builds the tree's shape. `treeScenery.ts` makes the forest, grass, falling leaves and wind, and `components/TreeArt.tsx` draws the tree as SVG layers.
  - `sunrise.ts` is the lake sunrise (canvas).
  - `camera.ts` is the slow drifting camera that gives the scenes depth, and `twinkle.ts` is how every star twinkles.
- [`src/styles/`](src/styles/) has one stylesheet per part of the site, loaded in order by [`src/styles.css`](src/styles.css).
- [`src/memory.ts`](src/memory.ts) keeps the painted sky and how far the sun rose, so later screens can show them again. A reload forgets them.

## Privacy

There are no analytics, cookies or accounts. One `localStorage` flag notes that the browser has visited before, so it can open at Home; it holds nothing else. Answers live only in the page's memory, unless the visitor chooses to share one on a wall. Then that text alone goes to the site's database, anonymously, and waits for approval before anyone sees it. Sharing also keeps a random key in the browser (`localStorage`, like a cookie), so the visitor has one answer and one verse they can change or take down later. The database stores only a hash of that key. Nothing is stored for someone who doesn't share.

The back button needs browser history. Each history entry records only which screen of the journey it was and, in the hard-time area, the feeling chosen from the list (for example "lonely"). Nothing they type is recorded, and feelings never appear in the address. The one exception is an open reading week, whose address (such as `#week/anxious/3`) shows the plan and day so it can be bookmarked. Changing day doesn't add a history entry.

The production build includes a Content Security Policy (see `vite.config.ts`). It stops the browser from loading anything from another server or sending data anywhere, except to the site's own Supabase database, for the walls. (If `VITE_SUPABASE_URL` isn't set, nothing can be sent at all.) The font is bundled with the site rather than fetched from Google. Outside links (Bible chapters, findahelpline.com) open only when someone chooses to follow them.

## Accessibility

- On a touch screen the page scrolls, so the sky and the tree wait for a tap before they take the finger ("tap to start painting"), and a "Done" button lets the page scroll again. The sunrise needs only a still finger, so a moving finger scrolls past it. Mouse, keyboard and a laptop's touchscreen work straight away, as before.
- Every interaction has a keyboard equivalent:
  - Sky: arrow keys to paint, Space for a bloom.
  - Tree: arrows or Space to change the season.
  - Sunrise: hold Space.
  - Sitting with the sunrise, and the hard-time screens: Escape to go back.
- Screen readers get instructions and announcements for each scene.
- `prefers-reduced-motion` turns off the drifting camera (parallax), swaying, falling and fades. The pauses keep their length.
- Text keeps readable contrast over every background. Windows high-contrast mode is supported.

## Testing shortcuts (dev server only)

These are stripped from the production build.

| URL | Opens |
|---|---|
| `?scene=sky&paint` | the sky, already partly painted |
| `?scene=tree&season=3` | the tree in a given season (0 to 4) |
| `?scene=sit&sun=0.6` | "just sit here", with the sun partly up (0 to 1) |
| `?scene=god-is&trait=5&reveal` | a "God is" trait (0 to 9), already revealed |
| `?scene=home` | Home |
| `?scene=verses` | the verse wall |
| `?scene=answers` | the answer wall, on its own |
| `?scene=hard-time` | the hard-time hub |
| `?scene=feeling&feeling=lonely` | a feeling's three paths |
| `?scene=feeling-verse&feeling=lonely` | its verses |
| `?scene=feeling-people&feeling=lonely` | its people |
| `?scene=stories` | all the stories |
| `#week/anxious/3` | opens that week at that day (also works in production) |
