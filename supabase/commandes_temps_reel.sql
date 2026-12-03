-- Commandes en temps réel : signal vide « commandes:<entreprise> » quand une commande est ajoutée, modifiée ou retirée.
-- Une synchro qui réécrit une commande sans rien changer n'envoie rien.
-- À exécuter dans Supabase > SQL Editor > New query > Run

create or replace function signaler_commandes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at') = (to_jsonb(old) - 'updated_at') then
    return null;
  end if;
  perform realtime.send('{}'::jsonb, 'change', 'commandes:' || coalesce(new.entreprise_id, old.entreprise_id)::text, false);
  return null;
end;
$$;

drop trigger if exists signaler_commandes on commandes_en_ligne;
create trigger signaler_commandes after insert or update or delete on commandes_en_ligne
for each row execute function signaler_commandes();
