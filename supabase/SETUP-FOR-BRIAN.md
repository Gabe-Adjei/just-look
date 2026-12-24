# Brian: what to do after pulling

Gabe added two things on top of your walls:

1. **A "What's your favorite Bible verse?" wall**, a section at the bottom of the page under the reading weeks. It's separate from your "Who is God?" wall and uses its own table. It uses your `shareVerse` and `listVerses`. Only real verses can be shared: people type the words they remember or where it's found, and it's checked against the World English Bible, which now ships with the site.
2. **One answer and one verse per person**, which they can change or take down. This works like a cookie, with no accounts or sign-in.

You need to run **up to two SQL files, once each**, in the Supabase **SQL Editor**. Both are safe to run again.

## Steps

1. **Pull and install:**
   ```
   git pull
   npm install
   ```
2. **Make sure the `favorite_verses` table exists.** If it already does, skip this; running it anyway changes nothing.
   - Paste in [`favorite_verses.sql`](favorite_verses.sql) and press **Run**.
   - It uses the same rules as `god_answers`: anyone can add a verse, only approved ones can be read, and everything starts with `approved = false`.
3. **Turn on "one each".** Paste in [`one-each.sql`](one-each.sql) and press **Run**. It does two things:
   - Adds a `token_hash` column to `god_answers` and `favorite_verses`.
   - Adds four functions: `my_posts`, `share_my_answer`, `share_my_verse` and `remove_my_post`.
4. **Check it worked.** Under **Database → Functions** you should see those four functions.
5. **Try it.** With your `.env.local` in place, run `npm run dev`:
   - **Verse wall:** open http://localhost:5173/, scroll to the bottom (under the reading weeks), type `jn 3 16` and press **Share it**.
     - It should show **Your verse** with "It will join the others once it's been read."
     - Reload: it should still be there.
     - Press **Change it**, share a different verse, and check the Table Editor: there should still be **one** row with your `token_hash`, now holding the new verse, back to `approved = false`.
   - **Answers:** open http://localhost:5173/, answer the question and tick **Add my answer to the wall**.
     - The wall after the pause should show **Yours** above everyone else's.
     - Next time you answer, the checkbox reads **Replace my answer on the wall**.

Approving works as before: tick `approved` in the Table Editor. When someone changes a post, it goes back to `approved = false` and needs approving again. That way nobody can swap an approved answer for something else.

## How it works

- **When someone first shares:** their browser makes a random 64-character key and saves it in `localStorage` as `just-look:key`. This only happens when they share, never just for visiting.
- **What's sent:** the key goes only to the four functions. The database stores a **SHA-256 hash** of it in `token_hash`, never the key itself.
- **One per person:** a unique index on `token_hash` allows one answer and one verse per key. Sharing again updates the same row.
- **What the functions do:** they are `security definer`, but each only touches rows whose hash matches the key it's given. Nobody can read, change or delete someone else's post without their key. Your existing table rules are unchanged.
- **Before you run `one-each.sql`:** the site notices the functions are missing (Supabase answers `PGRST202`). It falls back to your plain inserts, doesn't keep a key it can't use, and hides "Change it" and "Take it down". So nothing breaks in the meantime.
- **Lost keys:** if someone clears their browser data, the key is gone. Their post stays up, but they can't change it from that browser. You can still delete it in the dashboard.

## What changed in the code

| File | What |
|---|---|
| `src/lib/db.ts` | Your file. `share()` now tries the key functions first, then falls back to your insert. Added `myPosts`, `removeMine` and the types at the bottom. Your existing functions keep their names and results. |
| `src/lib/key.ts` | Makes, reads and forgets the browser key. |
| `src/scenes/Wall.tsx` | Your wall. It now shows **Yours** (with whether it's up yet) above the others, with **Take it down**, and leaves it out of everyone else's list. |
| `src/scenes/Question.tsx` | Your question page. The checkbox reads **Replace my answer on the wall** when they already have one. |
| `src/sections/FavoriteVerses.tsx` | The verse wall, at the bottom of the page. |
| `src/lib/bible/` | The World English Bible (public domain), one file per book, loaded only when needed. `scripts/build-bible.mjs` rebuilds it from eBible.org. |
| `supabase/favorite_verses.sql`, `supabase/one-each.sql` | The SQL to run. |

If anything in Supabase doesn't match (for example, a column has a different name, or `id` isn't a number), tell Gabe. The SQL only needs those names changed.
