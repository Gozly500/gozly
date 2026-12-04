-- Suivi du stock : la caisse retire à la vente et ajoute à la réception.
-- À exécuter dans Supabase > SQL Editor > New query > Run
alter table produits_inventaire add column if not exists suivi_stock boolean not null default false;

-- Journal des mouvements. L'identifiant vient de la caisse : un envoi répété (réseau coupé) ne compte qu'une fois.
create table if not exists stock_mouvements (
  id uuid primary key,
  entreprise_id uuid not null references entreprises(id) on delete cascade,
  produit_id uuid not null references produits_inventaire(id) on delete cascade,
  delta integer not null,
  motif text not null,
  cree_le timestamptz not null default now()
);
alter table stock_mouvements enable row level security;
grant select on stock_mouvements to authenticated;
grant all on stock_mouvements to service_role;
drop policy if exists "Lire les mouvements de son entreprise" on stock_mouvements;
create policy "Lire les mouvements de son entreprise" on stock_mouvements for select to authenticated
using (est_membre(entreprise_id) or is_admin());

create or replace function ajuster_stock(p_id uuid, p_produit uuid, p_delta integer, p_motif text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_entreprise uuid;
  v_quantite integer;
begin
  select entreprise_id into v_entreprise from produits_inventaire where id = p_produit;
  if v_entreprise is null or not est_membre(v_entreprise) then
    raise exception 'Produit introuvable' using errcode = 'P0002';
  end if;
  insert into stock_mouvements (id, entreprise_id, produit_id, delta, motif)
  values (p_id, v_entreprise, p_produit, p_delta, p_motif) on conflict (id) do nothing;
  if found then
    update produits_inventaire
    set quantite = quantite + p_delta, suivi_stock = suivi_stock or p_motif = 'reception', updated_at = now()
    where id = p_produit;
  end if;
  select quantite into v_quantite from produits_inventaire where id = p_produit;
  return v_quantite;
end $$;
revoke all on function ajuster_stock(uuid, uuid, integer, text) from public;
grant execute on function ajuster_stock(uuid, uuid, integer, text) to authenticated;
