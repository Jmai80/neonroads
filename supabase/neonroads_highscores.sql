-- Neonroads: topplista per bana. Ligger i Supabase-projektet "cityguess".
-- Redan körd i projektet; filen finns här som dokumentation och för att kunna återskapa tabellen.
create table public.neonroads_highscores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 16),
  level smallint not null check (level between 1 and 10),
  time_ms integer not null check (time_ms between 3000 and 600000),
  -- Fuskskydd: snabbaste möjliga tid per bana enligt lösaren (verktyg/losare.js)
  -- minus 20 procents marginal. Ändras en bana måste gränsen ses över.
  constraint neonroads_tid_rimlig check (time_ms >= case level
    when 1 then 8100 when 2 then 7100 when 3 then 6000 when 4 then 6400 when 5 then 5600
    when 6 then 5200 when 7 then 5000 when 8 then 6000 when 9 then 5300 when 10 then 8700 end)
);

create index neonroads_highscores_level_time_idx
  on public.neonroads_highscores (level, time_ms, created_at);

alter table public.neonroads_highscores enable row level security;

create policy "Alla kan läsa topplistan"
  on public.neonroads_highscores for select to anon, authenticated using (true);
create policy "Alla kan spara en tid"
  on public.neonroads_highscores for insert to anon, authenticated with check (true);

grant select, insert on public.neonroads_highscores to anon, authenticated;

-- Banrekordet per bana, för menyn
create view public.neonroads_rekord with (security_invoker = on) as
  select distinct on (level) level, name, time_ms
  from public.neonroads_highscores
  order by level, time_ms, created_at;

grant select on public.neonroads_rekord to anon, authenticated;
