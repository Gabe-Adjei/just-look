-- One answer and one verse per visitor, which they can change or take down.
-- Run once in the Supabase SQL Editor (safe to run again). Needs the
-- god_answers and favorite_verses tables to exist (see favorite_verses.sql).
--
-- How it works, with no accounts or sign-in (like a cookie):
-- - The first time someone shares, their browser makes a long random key and
--   keeps it (src/lib/key.ts). It's only ever sent to the functions below.
-- - The database stores a SHA-256 hash of the key, never the key itself.
-- - The functions find "their" answer and verse by that hash: sharing again
--   replaces the old one, and they can take it down. Nobody can see or touch
--   a post without the key that made it.
-- - A changed post goes back to approved = false, so it's read again before
--   anyone sees it (an approved answer can't be swapped for something else).
--
-- The tables' existing rules are unchanged. Until this has been run, the site
-- falls back to adding posts the old way (no replacing).

alter table public.god_answers add column if not exists token_hash text;
alter table public.favorite_verses add column if not exists token_hash text;
create unique index if not exists god_answers_token_hash on public.god_answers (token_hash) where token_hash is not null;
create unique index if not exists favorite_verses_token_hash on public.favorite_verses (token_hash) where token_hash is not null;

-- The hash of a browser's key. Short keys are refused, so they can't be guessed.
create or replace function public.post_key_hash(p_token text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if p_token is null or char_length(p_token) < 32 then
    raise exception 'invalid key';
  end if;
  return encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
end $$;

-- Their answer and verse, if they have them: { answer: {...} | null, verse: {...} | null }.
create or replace function public.my_posts(p_token text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'answer', (select json_build_object('id', a.id, 'answer', a.answer, 'approved', a.approved)
               from public.god_answers a where a.token_hash = public.post_key_hash(p_token)),
    'verse',  (select json_build_object('id', v.id, 'reference', v.reference, 'verse', v.verse, 'approved', v.approved)
               from public.favorite_verses v where v.token_hash = public.post_key_hash(p_token))
  );
$$;

-- Share their answer, or replace the one they have. Either way it waits for approval.
create or replace function public.share_my_answer(p_token text, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_hash text := public.post_key_hash(p_token);
  v_answer text := btrim(p_answer);
begin
  if char_length(v_answer) not between 1 and 1000 then  -- LIMITS.answer in src/lib/db.ts
    raise exception 'answer must be 1 to 1000 characters';
  end if;
  update public.god_answers set answer = v_answer, approved = false, created_at = now()
    where token_hash = v_hash;
  if not found then
    insert into public.god_answers (answer, approved, token_hash) values (v_answer, false, v_hash);
  end if;
end $$;

-- Share their favorite verse, or replace the one they have.
create or replace function public.share_my_verse(p_token text, p_reference text, p_verse text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_hash text := public.post_key_hash(p_token);
  v_reference text := btrim(p_reference);
  v_verse text := btrim(p_verse);
begin
  if char_length(v_reference) not between 1 and 40 or char_length(v_verse) not between 1 and 600 then  -- LIMITS in db.ts
    raise exception 'verse too long or empty';
  end if;
  update public.favorite_verses set reference = v_reference, verse = v_verse, approved = false, created_at = now()
    where token_hash = v_hash;
  if not found then
    insert into public.favorite_verses (reference, verse, approved, token_hash) values (v_reference, v_verse, false, v_hash);
  end if;
end $$;

-- Take their answer ('answer') or verse ('verse') down.
create or replace function public.remove_my_post(p_token text, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'answer' then
    delete from public.god_answers where token_hash = public.post_key_hash(p_token);
  elsif p_kind = 'verse' then
    delete from public.favorite_verses where token_hash = public.post_key_hash(p_token);
  end if;
end $$;

-- Only these four are callable from the site, and each needs the key.
revoke all on function public.post_key_hash(text) from public, anon, authenticated;
revoke all on function public.my_posts(text) from public;
revoke all on function public.share_my_answer(text, text) from public;
revoke all on function public.share_my_verse(text, text, text) from public;
revoke all on function public.remove_my_post(text, text) from public;
grant execute on function public.my_posts(text) to anon, authenticated;
grant execute on function public.share_my_answer(text, text) to anon, authenticated;
grant execute on function public.share_my_verse(text, text, text) to anon, authenticated;
grant execute on function public.remove_my_post(text, text) to anon, authenticated;
