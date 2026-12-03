-- Liste de réappro en temps réel : à chaque changement, la base envoie un signal vide sur le sujet « reappro:<entreprise> ».
-- Aucune donnée ne passe par le signal : l'écran relit ensuite la liste avec ses droits habituels.
-- À exécuter dans Supabase > SQL Editor > New query > Run

create or replace function signaler_reappro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send('{}'::jsonb, 'change', 'reappro:' || coalesce(new.entreprise_id, old.entreprise_id)::text, false);
  return null;
end;
$$;

drop trigger if exists signaler_reappro on demandes_reappro;
create trigger signaler_reappro
after insert or update or delete on demandes_reappro
for each row execute function signaler_reappro();
