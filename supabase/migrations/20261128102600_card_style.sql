-- =====================================================================
-- Carte Mémoire · La carte de collection à partager : le style choisi par le membre
--
-- Dans la fenêtre « Ma carte », le membre choisit le design de sa carte, sa police, sa
-- couleur et ses neuf jaquettes, puis « Enregistrer ». Ses choix sont gardés avec son compte,
-- pour les retrouver sur tous ses appareils (et pour que les visiteurs de sa collection
-- publique voient sa carte telle qu'il l'a voulue) :
--   { "v": 1, "theme": "synthwave", "font": "design", "accent": null, "covers": ["12", "57"] }
-- Le site ne garde que les valeurs qu'il connaît ; la base veille à la forme et à la taille.
--
-- Le profil se lit par tous : une collection privée ne doit rien y laisser voir de ses jeux.
-- Tant que la collection est privée, les jaquettes choisies (des jeux de la collection) ne
-- sont pas gardées dans le profil (le site les garde alors sur l'appareil).
-- =====================================================================

alter table public.profile add column card_style jsonb;
alter table public.profile add constraint profile_card_style_check
  check (card_style is null or (jsonb_typeof(card_style) = 'object' and pg_column_size(card_style) <= 1000));
comment on column public.profile.card_style is
  'Carte de collection à partager : design, police, couleur et jaquettes choisis par le membre (jaquettes seulement si sa collection est publique)';
grant update (card_style) on public.profile to authenticated;

create function public.profile_card_style_private()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.public_collection and new.card_style ? 'covers' then
    new.card_style := new.card_style - 'covers';
  end if;
  return new;
end;
$$;
revoke execute on function public.profile_card_style_private() from public, anon, authenticated;

create trigger profile_card_style_private
before insert or update of card_style, public_collection on public.profile
for each row execute function public.profile_card_style_private();
