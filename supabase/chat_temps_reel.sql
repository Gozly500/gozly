-- Discussion en temps réel : signaux vides « chat:<conversation> » (messages, réactions) et « presence:<conversation> » (écrit, vu).
-- Aucune donnée ne passe par le signal : l'écran relit ensuite par les routes habituelles.
-- À exécuter dans Supabase > SQL Editor > New query > Run

create or replace function signaler_chat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send('{}'::jsonb, 'change', 'chat:' || coalesce(new.conversation_id, old.conversation_id)::text, false);
  return null;
end;
$$;

create or replace function signaler_chat_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare conv uuid;
begin
  select conversation_id into conv from messages where id = coalesce(new.message_id, old.message_id);
  if conv is not null then
    perform realtime.send('{}'::jsonb, 'change', 'chat:' || conv::text, false);
  end if;
  return null;
end;
$$;

create or replace function signaler_chat_presence() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.ecrit_at is distinct from old.ecrit_at or new.lu_at is distinct from old.lu_at then
    perform realtime.send('{}'::jsonb, 'change', 'presence:' || new.conversation_id::text, false);
  end if;
  return null;
end;
$$;

drop trigger if exists signaler_chat on messages;
create trigger signaler_chat after insert or update or delete on messages
for each row execute function signaler_chat();

drop trigger if exists signaler_chat_reaction on message_reactions;
create trigger signaler_chat_reaction after insert or update or delete on message_reactions
for each row execute function signaler_chat_reaction();

drop trigger if exists signaler_chat_presence on chat_presence;
create trigger signaler_chat_presence after insert or update on chat_presence
for each row execute function signaler_chat_presence();
