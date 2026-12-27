# Just Look

A quiet, interactive site around one question: *Who is God?* It's for people who don't believe, and for believers whose faith has gone dry.

To change the code or the words, read [CONTRIBUTING.md](CONTRIBUTING.md): where everything lives, how a visit flows, and how to add a feeling, a reading week or a story.

## Run it

Use Node.js 22.13+ or 24 LTS. The tests run TypeScript directly with Node's built-in test runner.

```sh
npm ci
npm run dev              # http://localhost:5173
npm run dev -- --host    # also reachable from a phone on the same Wi-Fi
```

## Check a change

`npm run check` runs lint, the tests, strict TypeScript checks and the production build. Use `npm test` for the tests alone.

The tests cover navigation, bookmarks, content links, verse lookup, and the opening's playback with simulated visibility and audio events. For visual checks, open the site on a wide screen and a phone in both orientations:

1. Watch the white light of the opening expand to all four corners. The question should appear after the stars settle, even if sound is blocked.
2. Skip, type a few words, then replay the opening. The answer should still be there. Switch tabs during playback and confirm it resumes where it paused.
3. Check reduced motion and a direct reading bookmark such as `#week/anxious/3`. Both should bypass autoplay.

### Testing shortcuts (dev server only)

Add these to the address to open a screen directly. They are stripped from the production build.

| URL | Opens |
|---|---|
| `?scene=question` | the first question, with the opening |
| `?scene=sky&paint` | the sky, already partly painted |
| `?scene=tree&season=3` | the tree in a given season (0 to 4) |
| `?scene=sit&sun=0.6` | "Sit with the sunrise", with the sun partly up (0 to 1) |
| `?scene=god-is&trait=5&reveal` | a "God is" trait (0 to 9), already revealed |
| `?scene=home` | Home |
| `?scene=verses` | the verse wall |
| `?scene=answers` | the answer wall, on its own |
| `?scene=hard-time` | the hard-time hub |
| `?scene=feeling&feeling=lonely` | a feeling's three paths |
| `?scene=feeling-verse&feeling=lonely` | its verses |
| `?scene=feeling-people&feeling=lonely` | its people |
| `?scene=stories` | all the stories |
| `#week/anxious/3` | that week at that day (also works in production) |

## Build and publish

```sh
npm run build        # outputs a static site to dist/
npm run preview      # check the built version locally
```

`dist/` is plain static files with no server. You can upload it to any static host, such as Netlify, Cloudflare Pages, GitHub Pages or Vercel.

## The shared walls (database)

Visitors can choose to share their answer to "Who is God?" or a favorite verse, and everyone can read the approved ones. These live in a [Supabase](https://supabase.com) database, in two tables: `god_answers` and `favorite_verses`. [`src/lib/data/db.ts`](src/lib/data/db.ts) is the only code that talks to it.

- **Settings.** Put the project's URL and publishable key in `.env.local` (git ignores it), then restart the dev server:
  ```
  VITE_SUPABASE_URL=https://your-project.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  ```
  Both are safe in the website: the key can only do what the tables' rules allow. **Never use the `sb_secret_` key here.** On your host, add the same two settings as environment variables before building. Without them the site builds and works, but sends nothing, and the walls and sharing are hidden.
- **The answer wall.** On the first "Who is God?" question, visitors can tick "Add my answer to the wall" (off by default). After the pause, the wall ([`Wall.tsx`](src/scenes/journey/Wall.tsx)) shows approved answers, scattered like stars.
- **The verse wall.** "What's your favorite Bible verse?" ([`Verses.tsx`](src/scenes/scripture/Verses.tsx)) is reached through **Explore Scripture** on Home or **Learn** in the header. There's one box: visitors type the verse the way they remember it, or where it's found. A reference is checked and corrected against the World English Bible ("jn 3 16" becomes John 3:16; "Psalm 151:1" says Psalms has 150 chapters). Words are searched across the whole Bible and the closest verses are offered to choose from ("you don't know what I'm doing now but later you'll understand" finds John 13:7). Only a real verse, in the WEB's exact words, can be shared. Without a database, the verse lookup still works and sharing is hidden.
- **One each.** Each visitor has one answer and one verse, which they can change or take down. See [`supabase/SETUP-FOR-BRIAN.md`](supabase/SETUP-FOR-BRIAN.md). If the verse table doesn't exist yet, [`supabase/favorite_verses.sql`](supabase/favorite_verses.sql) creates it with the same rules as `god_answers` (safe to run more than once).
- **Rules.** Visitors can add posts and read approved ones, nothing else. Every post starts with `approved = false` and stays hidden.
- **Approving.** In the Supabase dashboard, open **Table Editor**, choose a table, and tick `approved` on the posts you're happy to show. Delete the rest.
- **Safety.** Posts with crisis words are never sent; the person sees the help numbers instead. Posts are anonymous, with no names or emails.
- **Size.** The database library downloads only the first time a wall is used.

## The Bible text

The whole World English Bible (public domain) ships with the site in [`src/lib/data/bible/`](src/lib/data/bible/), so verses can be checked and filled in without asking another server. Each book is its own small file, downloaded only when someone looks up a verse in it. The files are generated from eBible.org's download; never edit them by hand. To update them:

1. Download https://ebible.org/Scriptures/eng-web_vpl.zip and unzip it.
2. Run `npm run bible -- path/to/eng-web_vpl.txt`.

## Privacy

There are no analytics, tracking or accounts. Answers live only in the page's memory, unless the visitor chooses to share one on a wall. Then that text alone goes to the site's database, anonymously, and waits for approval before anyone sees it.

The browser saves two things in `localStorage`: the chosen theme (`just-look:palette`), and, once someone shares, a random key (`just-look:key`) so they can change or take down their own answer and verse later. The database stores only a hash of that key.

The back button needs browser history. Each history entry records only which screen it was and, in the hard-time area, the feeling chosen from the list (for example "lonely"). Nothing they type is recorded, and feelings never appear in the address. The one exception is an open reading week, whose address (such as `#week/anxious/3`) shows the plan and day so it can be bookmarked.

The production build includes a Content Security Policy (see `vite.config.ts`). It stops the browser from loading anything from another server or sending data anywhere, except to the site's own Supabase database, for the walls. (If `VITE_SUPABASE_URL` isn't set, nothing can be sent at all.) The font is bundled with the site rather than fetched from Google. Outside links (Bible chapters, findahelpline.com) open only when someone chooses to follow them.

## Accessibility

- On a touch screen the page scrolls, so the sky and the tree wait for a tap before they take the finger ("tap to start painting", "tap to begin"), and a "Done" button lets the page scroll again. The sunrise needs only a still finger, so a moving finger scrolls past it. Mouse, keyboard and a laptop's touchscreen work straight away.
- Every interaction has a keyboard equivalent:
  - Sky: arrow keys to paint, Space for a bloom.
  - Tree: arrows or Space to change the season.
  - Sunrise: hold Space.
  - Sitting with the sunrise, and the hard-time screens: Escape to go back.
- Screen readers get instructions and announcements for each screen, and focus moves to each new screen's heading.
- `prefers-reduced-motion` turns off the drifting camera, swaying, falling and fades. The pauses keep their length.
- Text keeps readable contrast over every background. Windows high-contrast mode is supported.
