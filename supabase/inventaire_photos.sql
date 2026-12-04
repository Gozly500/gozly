-- Photos des produits (Inventaire et caisse). À exécuter dans Supabase > SQL Editor > New query > Run
alter table produits_inventaire add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', true, 307200, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Chaque entreprise écrit seulement dans son dossier (« <entreprise_id>/<fichier> »).
drop policy if exists "Ajouter les photos de ses produits" on storage.objects;
create policy "Ajouter les photos de ses produits" on storage.objects for insert to authenticated
with check (bucket_id = 'produits' and (est_membre(((storage.foldername(name))[1])::uuid) or is_admin()));

drop policy if exists "Voir les photos de ses produits" on storage.objects;
create policy "Voir les photos de ses produits" on storage.objects for select to authenticated
using (bucket_id = 'produits' and (est_membre(((storage.foldername(name))[1])::uuid) or is_admin()));

drop policy if exists "Retirer les photos de ses produits" on storage.objects;
create policy "Retirer les photos de ses produits" on storage.objects for delete to authenticated
using (bucket_id = 'produits' and (est_membre(((storage.foldername(name))[1])::uuid) or is_admin()));
