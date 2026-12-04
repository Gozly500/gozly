-- Nom de famille du client, à part (pour trier les commandes). À exécuter dans Supabase > SQL Editor > Run
alter table commandes_en_ligne add column if not exists client_famille text;
