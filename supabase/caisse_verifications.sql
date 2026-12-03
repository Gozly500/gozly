-- Caisse : demande d'accès par entreprise, vérifiée à la main par un admin Gozly.
-- Le document est dans un espace de stockage PRIVÉ ; seul le serveur (service_role) l'écrit et le lit.
-- À exécuter dans Supabase > SQL Editor > New query > Run

create table if not exists caisse_verifications (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null unique references entreprises(id) on delete cascade,
  profil_id uuid references profils(id) on delete set null,
  type_commerce text not null check (type_commerce in ('detaillant', 'restaurant')),
  vingt_places boolean not null default false,
  document_chemin text not null,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'approuvee', 'refusee')),
  created_at timestamptz not null default now(),
  traitee_le timestamptz
);

alter table caisse_verifications enable row level security;

drop policy if exists "Lire la vérification caisse de son entreprise" on caisse_verifications;
create policy "Lire la vérification caisse de son entreprise"
on caisse_verifications for select to authenticated
using (est_membre(entreprise_id) or is_admin());

grant select on caisse_verifications to authenticated;
grant all on caisse_verifications to service_role;

insert into storage.buckets (id, name, public) values ('caisse-verifications', 'caisse-verifications', false)
on conflict (id) do nothing;
