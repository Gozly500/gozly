-- Cartes-cadeaux : seules les cartes avec de l'argent existent (solde à 0 = ligne effacée, la carte est réutilisable).
-- Journal compact d'une ligne par opération, effacé après 90 jours. Toute écriture passe par carte_cadeau_operation().
-- À exécuter dans Supabase > SQL Editor > New query > Run

create table if not exists cartes_cadeaux (
  entreprise_id uuid not null references entreprises(id) on delete cascade,
  code text not null check (length(code) between 3 and 64),
  solde_cents integer not null check (solde_cents > 0),
  derniere_le timestamptz not null default now(),
  primary key (entreprise_id, code)
);

create table if not exists cartes_cadeaux_journal (
  id bigint generated always as identity primary key,
  entreprise_id uuid not null references entreprises(id) on delete cascade,
  code text not null,
  type text not null check (type in ('activation', 'achat', 'recharge', 'suppression')),
  montant_cents integer not null,
  par uuid,
  le timestamptz not null default now()
);
create index if not exists cartes_cadeaux_journal_idx on cartes_cadeaux_journal (entreprise_id, code, le desc);

alter table cartes_cadeaux enable row level security;
alter table cartes_cadeaux_journal enable row level security;

drop policy if exists "Lire les cartes de son entreprise" on cartes_cadeaux;
create policy "Lire les cartes de son entreprise" on cartes_cadeaux for select to authenticated using (est_membre(entreprise_id) or is_admin());
drop policy if exists "Lire le journal de son entreprise" on cartes_cadeaux_journal;
create policy "Lire le journal de son entreprise" on cartes_cadeaux_journal for select to authenticated using (est_membre(entreprise_id) or is_admin());

grant select on cartes_cadeaux, cartes_cadeaux_journal to authenticated;
grant all on cartes_cadeaux, cartes_cadeaux_journal to service_role;

create or replace function carte_cadeau_operation(p_entreprise uuid, p_code text, p_type text, p_montant integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  avant integer;
  apres integer;
  applique integer;
begin
  if auth.uid() is null or not est_membre(p_entreprise) then raise exception 'refuse'; end if;
  if p_type <> 'suppression' and (p_montant is null or p_montant <= 0 or p_montant > 100000) then raise exception 'montant'; end if;

  select solde_cents into avant from cartes_cadeaux where entreprise_id = p_entreprise and code = p_code for update;

  if p_type = 'activation' then
    if avant is not null then raise exception 'existe'; end if;
    insert into cartes_cadeaux (entreprise_id, code, solde_cents) values (p_entreprise, p_code, p_montant);
    apres := p_montant;
    applique := p_montant;
  else
    if avant is null then raise exception 'inconnue'; end if;
    if p_type = 'achat' then apres := greatest(avant - p_montant, 0);
    elsif p_type = 'recharge' then apres := avant + p_montant;
    elsif p_type = 'suppression' then apres := 0;
    else raise exception 'type';
    end if;
    applique := apres - avant;
    if apres = 0 then
      delete from cartes_cadeaux where entreprise_id = p_entreprise and code = p_code;
    else
      update cartes_cadeaux set solde_cents = apres, derniere_le = now() where entreprise_id = p_entreprise and code = p_code;
    end if;
  end if;

  insert into cartes_cadeaux_journal (entreprise_id, code, type, montant_cents, par) values (p_entreprise, p_code, p_type, applique, auth.uid());
  delete from cartes_cadeaux_journal where entreprise_id = p_entreprise and le < now() - interval '90 days';
  return apres;
end;
$$;

revoke all on function carte_cadeau_operation(uuid, text, text, integer) from public, anon;
grant execute on function carte_cadeau_operation(uuid, text, text, integer) to authenticated;

-- Temps réel : signal vide « cartes:<entreprise> ».
create or replace function signaler_cartes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send('{}'::jsonb, 'change', 'cartes:' || coalesce(new.entreprise_id, old.entreprise_id)::text, false);
  return null;
end;
$$;
drop trigger if exists signaler_cartes on cartes_cadeaux;
create trigger signaler_cartes after insert or update or delete on cartes_cadeaux
for each row execute function signaler_cartes();
