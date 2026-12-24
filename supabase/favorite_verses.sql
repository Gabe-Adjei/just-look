-- The table for "What's your favorite Bible verse?" (src/sections/FavoriteVerses.tsx,
-- through shareVerse and listVerses in src/lib/db.ts).
-- Same rules as god_answers: visitors can add a verse and read approved ones,
-- nothing else. Every verse starts hidden until it's approved.
--
-- Safe to run more than once: if the table and its rules already exist,
-- nothing changes. Run it in the Supabase SQL Editor.

create table if not exists public.favorite_verses (
  id         bigint generated always as identity primary key,
  reference  text not null check (char_length(btrim(reference)) between 1 and 40),   -- LIMITS.reference in db.ts
  verse      text not null check (char_length(btrim(verse)) between 1 and 600),      -- LIMITS.verse in db.ts
  approved   boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists favorite_verses_approved
  on public.favorite_verses (created_at desc) where approved;

alter table public.favorite_verses enable row level security;

do $$
begin
  -- Anyone can add a verse, but never an already-approved one.
  if not exists (select 1 from pg_policies where tablename = 'favorite_verses' and policyname = 'visitors add verses') then
    create policy "visitors add verses" on public.favorite_verses
      for insert to anon, authenticated with check (approved = false);
  end if;
  -- Anyone can read approved verses, and only those.
  if not exists (select 1 from pg_policies where tablename = 'favorite_verses' and policyname = 'everyone reads approved verses') then
    create policy "everyone reads approved verses" on public.favorite_verses
      for select to anon, authenticated using (approved);
  end if;
end $$;

grant insert (reference, verse) on public.favorite_verses to anon, authenticated;
grant select on public.favorite_verses to anon, authenticated;
