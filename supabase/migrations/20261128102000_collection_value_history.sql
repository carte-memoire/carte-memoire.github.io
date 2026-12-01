-- =====================================================================
-- Carte Mémoire · La cote d'une collection, mois après mois
-- =====================================================================
-- La valeur estimée d'une collection (somme des prix médians payés par les membres pour
-- chaque version, dans son état : my_collection_prices) change avec le temps : les prix
-- notés évoluent, la collection grandit. Le site n'en gardait que la valeur du jour.
-- Désormais, une photo par mois et par membre : la valeur, le nombre d'exemplaires et
-- combien ont une estimation. Elle est prise (ou mise à jour pour le mois en cours) quand
-- le membre ouvre Ma collection ; le dernier passage du mois fait foi.
-- Privé : chacun ne lit que la sienne, et personne n'y écrit directement.
-- =====================================================================

create table public.collection_value_month (
  profile_id    uuid not null references public.profile (id) on delete cascade,
  month         date not null constraint collection_value_month_first_day check (month = date_trunc('month', month)::date),
  value         numeric(12, 2) not null check (value >= 0),
  copies        int not null check (copies >= 0),
  valued_copies int not null check (valued_copies >= 0 and valued_copies <= copies),
  updated_at    timestamptz not null default now(),
  primary key (profile_id, month)
);
comment on table public.collection_value_month is 'Valeur estimée de chaque collection, une photo par mois (my_value_history). Privée.';

alter table public.collection_value_month enable row level security;
create policy "Read own value history" on public.collection_value_month
  for select to authenticated
  using (profile_id = (select auth.uid()));
revoke all on public.collection_value_month from anon, authenticated;
grant select on public.collection_value_month to authenticated;

-- La photo du mois en cours pour un membre : même calcul que my_collection_prices (médiane
-- arrondie, à partir de 5 membres), sur tous ses exemplaires possédés
create function private.record_collection_value(p_profile uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.collection_value_month (profile_id, month, value, copies, valued_copies)
  select p_profile, date_trunc('month', now())::date,
         coalesce(sum(round(s.median::numeric)), 0), count(c.id)::int, count(s.release_id)::int
  from public.collection_item c
  left join private.price_stats s
    on s.release_id = c.release_id
   and s.category = private.price_category(c.condition, c.acquisition, c.has_box, c.has_manual, c.has_media, false)
   and s.members >= 5
  where c.profile_id = p_profile
    and c.status = 'owned'
  on conflict (profile_id, month) do update
    set value = excluded.value, copies = excluded.copies, valued_copies = excluded.valued_copies, updated_at = now();
$$;
revoke execute on function private.record_collection_value(uuid) from public, anon, authenticated;

-- Pour le membre connecté : la photo du mois (prise ou mise à jour), puis tout l'historique
create function public.my_value_history()
returns table (month date, value numeric, copies int, valued_copies int)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return;
  end if;
  perform private.record_collection_value((select auth.uid()));
  return query
    select v.month, v.value, v.copies, v.valued_copies
    from public.collection_value_month v
    where v.profile_id = (select auth.uid())
    order by v.month;
end;
$$;
revoke execute on function public.my_value_history() from public, anon;
grant execute on function public.my_value_history() to authenticated;
