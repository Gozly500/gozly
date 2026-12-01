-- ============================================================
-- Caisse : les champs du catalogue ajoutés à l'Inventaire
-- (couleur des catégories ; code-barres, mode de prix, taxe, variantes et extras des produits).
-- Rien n'est supprimé. Les règles d'accès existantes s'appliquent aux nouvelles colonnes.
--
-- À exécuter dans Supabase > SQL Editor > New query > Run
-- ============================================================

alter table categories_inventaire add column if not exists couleur text;

alter table produits_inventaire add column if not exists prix numeric(10, 2);
alter table produits_inventaire add column if not exists code_barres text;
-- 'fixe' (prix par unité), 'kg' (prix au kilo) ou 'montant' (prix tapé à la caisse). Vide : fixe si un prix existe.
alter table produits_inventaire add column if not exists mode_prix text;
alter table produits_inventaire add column if not exists taxable boolean not null default false;
-- Listes de { "nom": "...", "prix": montant en cents }.
alter table produits_inventaire add column if not exists variantes jsonb;
alter table produits_inventaire add column if not exists extras jsonb;

alter table produits_inventaire drop constraint if exists produits_inventaire_mode_prix;
alter table produits_inventaire add constraint produits_inventaire_mode_prix check (mode_prix is null or mode_prix in ('fixe', 'kg', 'montant'));

-- Deux produits d'une entreprise ne peuvent pas partager un code-barres.
create unique index if not exists produits_inventaire_code_barres
  on produits_inventaire (entreprise_id, code_barres) where code_barres is not null and code_barres <> '';
