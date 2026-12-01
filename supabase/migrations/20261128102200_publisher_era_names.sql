-- =====================================================================
-- Carte Mémoire · Le nom d'un éditeur à l'époque de la sortie
--
-- Une société garde une seule fiche (public.company) et son nom actuel : Final Fantasy VII (PAL,
-- 1997) affichait donc « Sony Interactive Entertainment », nom pris en 2016. Les anciens noms
-- sont rangés par période dans public.company_former_name, et le champ calculé
-- public.era_name(release_company) donne le nom en vigueur à la date de la version (sa plus
-- ancienne date de sortie, sinon la première sortie du jeu ; sans date : le nom actuel).
-- Les liens ne changent pas : la version reste reliée à la même société, et la page « Tous les
-- jeux de… » réunit toujours toutes les époques.
--
-- Seuls les changements de nom d'une même société, aux dates vérifiées (Wikidata, nom officiel
-- avec dates ; Wikipédia), sont inscrits. Les cas ambigus (Square Enix avant 2003 : Square ou
-- Enix ? Bandai Namco avant 2006 : Namco ou Bandai ?…) sont listés pour les modérateurs dans
-- exports/audit-donnees-2026-12-01.md.
-- =====================================================================

create table public.company_former_name (
  id          bigint generated always as identity primary key,
  company_id  bigint not null references public.company (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  valid_from  date,
  valid_until date,
  source      text,
  constraint company_former_name_period check (valid_from is null or valid_until is null or valid_from < valid_until),
  constraint company_former_name_bounded check (valid_from is not null or valid_until is not null)
);
comment on table public.company_former_name is 'Anciens noms d''une société, par période [valid_from, valid_until) : nom affiché pour une sortie de cette période.';
create index on public.company_former_name (company_id);

alter table public.company_former_name enable row level security;
revoke all on public.company_former_name from anon, authenticated;
grant select on public.company_former_name to anon, authenticated;
create policy "Everyone reads former names" on public.company_former_name
  for select to anon, authenticated using (true);

-- Nom de l'éditeur à la date de la version (champ calculé : release_company(role, era_name, …))
create function public.era_name(rc public.release_company)
returns text
language sql
stable
set search_path = ''
as $$
  with d as (
    select coalesce(
      (select min(rr.release_date) from public.release_region rr where rr.release_id = rc.release_id),
      (select g.first_release_date from public.release r join public.game g on g.id = r.game_id where r.id = rc.release_id)
    ) as day
  )
  select coalesce(
    (select f.name from public.company_former_name f, d
     where f.company_id = rc.company_id and d.day is not null
       and (f.valid_from is null or d.day >= f.valid_from)
       and (f.valid_until is null or d.day < f.valid_until)
     order by f.valid_until nulls last
     limit 1),
    (select c.name from public.company c where c.id = rc.company_id)
  );
$$;
revoke execute on function public.era_name(public.release_company) from public;
grant execute on function public.era_name(public.release_company) to anon, authenticated;

-- Anciens noms, par élément Wikidata de la société
insert into public.company_former_name (company_id, name, valid_from, valid_until, source)
select c.id, v.name, v.valid_from::date, v.valid_until::date, v.source
from (values
  ('Q18594',   'Sony Computer Entertainment',            null,         '2016-04-01', 'Wikidata Q18594, nom officiel (1993-2016)'),
  ('Q41187',   'Sony',                                   null,         '2021-04-01', 'Wikidata Q41187, nom officiel (1958-2021)'),
  ('Q1933462', 'Psygnosis',                              null,         '2000-01-01', 'Studio Liverpool : nom Psygnosis jusqu''en 1999'),
  ('Q13403412','Konami',                                 null,         '2006-03-31', 'Konami Digital Entertainment, fondée le 31 mars 2006'),
  ('Q1194689', 'Namco Bandai Games',                     '2006-03-31', '2014-04-01', 'Wikipédia : Bandai Namco Entertainment'),
  ('Q1194689', 'Bandai Namco Games',                     '2014-04-01', '2015-04-01', 'Wikipédia : Bandai Namco Entertainment'),
  ('Q806259',  'Namco Bandai Holdings',                  '2005-09-29', '2014-04-01', 'Wikipédia : Bandai Namco Holdings'),
  ('Q753684',  'Infogrames',                             null,         '2003-05-07', 'Infogrames devient la marque Atari le 7 mai 2003'),
  ('Q527336',  'GT Interactive',                         null,         '2000-05-01', 'Wikidata Q527336, nom officiel (1993-2000)'),
  ('Q527336',  'Infogrames',                             '2000-05-01', '2003-05-07', 'Wikidata Q527336 : Infogrames, Inc. (2000-2003)'),
  ('Q930354',  'GT Interactive',                         null,         '2000-05-01', 'Wikidata Q930354, nom officiel (1993-2000)'),
  ('Q930354',  'Infogrames',                             '2000-05-01', '2003-05-07', 'Wikidata Q930354 : Infogrames, Inc. (2000-2003)'),
  ('Q854654',  'Sunrise',                                null,         '2022-04-01', 'Wikidata Q854654, nom officiel jusqu''au 31 mars 2022'),
  ('Q555273',  'Koch Media',                             null,         '2022-08-04', 'Wikipédia : Koch Media devient Plaion le 4 août 2022'),
  ('Q2319420', 'Warner Bros. Interactive Entertainment', '2004-01-14', '2022-01-01', 'Wikipédia : Warner Bros. Games, anciennement WBIE (2004-2021)'),
  ('Q1229035', 'Walt Disney Computer Software',          null,         '1994-12-05', 'Wikipédia : Disney Interactive Studios, anciens noms'),
  ('Q1229035', 'Disney Interactive',                     '1994-12-05', '2003-01-01', 'Wikipédia : Disney Interactive Studios, anciens noms'),
  ('Q1229035', 'Buena Vista Games',                      '2003-01-01', '2007-02-08', 'Wikipédia : renommée Disney Interactive Studios le 8 février 2007')
) as v(qid, name, valid_from, valid_until, source)
join public.company c on c.wikidata_id = v.qid;

-- « Bandai Namco Games » sans élément Wikidata (sorties de 2006 à 2008) : alors Namco Bandai Games
insert into public.company_former_name (company_id, name, valid_from, valid_until, source)
select c.id, 'Namco Bandai Games', '2006-03-31', '2014-04-01', 'Wikipédia : Bandai Namco Entertainment'
from public.company c
where c.name = 'Bandai Namco Games' and c.wikidata_id is null;
