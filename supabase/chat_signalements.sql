-- ============================================================
-- Discussion : un employé peut BLOQUER un collègue et SIGNALER un message
-- (exigé par les magasins d'applications pour toute messagerie).
--  - chat_blocages_perso : blocage choisi par l'employé (différent de chat_blocages,
--    posé par le propriétaire) ; seul l'employé peut le retirer.
--  - chat_signalements   : le message signalé, gardé tel quel, que l'entreprise
--    traite dans le tableau de bord (Discussion).
--
-- À exécuter dans Supabase > SQL Editor > New query > Run
-- ============================================================

create table if not exists chat_blocages_perso (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references entreprises(id) on delete cascade,
  employe_id uuid not null references employes(id) on delete cascade,
  bloque_id uuid not null references employes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (employe_id, bloque_id),
  check (employe_id <> bloque_id)
);

-- Lu et écrit seulement par le serveur (app employé).
alter table chat_blocages_perso enable row level security;
grant select, insert, update, delete on chat_blocages_perso to service_role;

create table if not exists chat_signalements (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references entreprises(id) on delete cascade,
  signale_par uuid references employes(id) on delete set null,
  signale_par_nom text not null,
  auteur_id uuid references employes(id) on delete set null,
  auteur_nom text not null,
  message_id uuid references messages(id) on delete set null,
  contenu text not null,
  raison text not null,
  traite_le timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists chat_signalements_entreprise on chat_signalements (entreprise_id, created_at desc);

alter table chat_signalements enable row level security;
grant select, update on chat_signalements to authenticated;
grant select, insert, update, delete on chat_signalements to service_role;

drop policy if exists "Un membre peut lire les signalements de son entreprise" on chat_signalements;
create policy "Un membre peut lire les signalements de son entreprise"
on chat_signalements for select to authenticated using (est_membre(entreprise_id) or is_admin());

drop policy if exists "Un membre peut traiter les signalements de son entreprise" on chat_signalements;
create policy "Un membre peut traiter les signalements de son entreprise"
on chat_signalements for update to authenticated using (est_membre(entreprise_id)) with check (est_membre(entreprise_id));

-- L'entreprise peut supprimer un message qui a été signalé (et seulement ceux-là).
grant delete on messages to authenticated;
drop policy if exists "Un membre peut supprimer un message signalé" on messages;
create policy "Un membre peut supprimer un message signalé"
on messages for delete to authenticated
using (exists (select 1 from chat_signalements s where s.message_id = messages.id and est_membre(s.entreprise_id)));
