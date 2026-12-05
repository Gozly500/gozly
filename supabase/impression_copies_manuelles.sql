-- Nombre de copies du bon pour les commandes saisies à la main (vide : comme les commandes en ligne).
-- À exécuter dans Supabase > SQL Editor > New query > Run
alter table entreprises add column if not exists impression_copies_manuelles smallint check (impression_copies_manuelles between 1 and 5);
