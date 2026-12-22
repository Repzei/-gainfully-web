-- Optaelling paa hjemmesiden uden cookies og uden personoplysninger: kun et tal pr. dag, handling og sprog.
-- Koeres een gang i Supabase SQL Editor.
create table if not exists public.web_counts (
  day date not null default current_date,
  event text not null,
  lang text not null,
  n integer not null default 0,
  primary key (day, event, lang)
);
alter table public.web_counts enable row level security;
revoke all on public.web_counts from anon, authenticated;

-- Siden kan kun laegge een til et tal fra den faste liste. Den kan hverken laese eller slette.
create or replace function public.count_web(p_event text, p_lang text)
returns void language sql security definer set search_path = '' as $$
  insert into public.web_counts as w (event, lang, n)
  select p_event, p_lang, 1
  where p_event in ('besoeg', 'bund', 'iphone', 'android')
    and p_lang in ('da', 'en', 'de', 'fr', 'es', 'pt-BR')
  on conflict (day, event, lang) do update set n = w.n + 1 where w.n < 1000000;
$$;
revoke all on function public.count_web(text, text) from public, authenticated;
grant execute on function public.count_web(text, text) to anon;
