-- Crea primero la cuenta ficticia en Supabase Auth. Ejecuta este bloque como administrador
-- de la instancia de demo, sustituyendo el marcador por el UUID que aparece en Auth.
do $$
declare
  demo_user constant uuid := '<UUID_DE_AUTH>';
  demo_org uuid;
begin
  perform 1 from auth.users where id = demo_user for update;
  if not found then
    raise exception 'Crea primero la cuenta de demostración en Supabase Auth';
  end if;

  if exists (select 1 from public.memberships where user_id = demo_user and active) then
    raise exception 'La cuenta ya tiene un despacho activo';
  end if;

  insert into public.profiles (user_id, display_name) values (demo_user, 'Usuario de demostración')
  on conflict (user_id) do nothing;

  insert into public.organizations (name) values ('Despacho de demostración') returning id into demo_org;
  insert into public.memberships (org_id, user_id, role) values (demo_org, demo_user, 'admin');
end;
$$;
