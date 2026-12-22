-- Refuerzos de seguridad. No borra ni modifica registros existentes.
-- Se puede ejecutar más de una vez.
begin;

-- 1. Solo los correos de vendedores_milosa pueden crear una cuenta.
-- Después de ejecutar este archivo se activa en Authentication > Hooks > Before User Created.
create or replace function public.solo_equipo_milosa(event jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.vendedores_milosa v where v.correo=lower(event->'user'->>'email')) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Acceso no autorizado.'));
end;
$$;
revoke all on function public.solo_equipo_milosa(jsonb) from public, anon, authenticated;
grant execute on function public.solo_equipo_milosa(jsonb) to supabase_auth_admin;

-- 2. Historial: cada cambio guarda la versión anterior. La app no puede leerlo ni borrarlo.
create table if not exists public.historial_envios_milosa (
  folio text not null,
  revision bigint not null,
  datos jsonb not null,
  editado_por uuid,
  editado_en timestamptz,
  reemplazado_por uuid,
  reemplazado_en timestamptz not null default now(),
  primary key (folio, revision)
);
alter table public.historial_envios_milosa enable row level security;
revoke all on public.historial_envios_milosa from public, anon, authenticated;
create or replace function public.guardar_historial_milosa() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.historial_envios_milosa(folio,revision,datos,editado_por,editado_en,reemplazado_por)
  values(old.folio,old.revision,old.datos,old.actualizado_por,old.actualizado_en,auth.uid())
  on conflict do nothing;
  return null;
end;
$$;
revoke all on function public.guardar_historial_milosa() from public, anon, authenticated;
drop trigger if exists guardar_historial on public.envios_milosa;
create trigger guardar_historial after update on public.envios_milosa
for each row when (old.datos is distinct from new.datos) execute function public.guardar_historial_milosa();

-- 3. Límites de tamaño para registros nuevos y para imágenes.
alter table public.envios_milosa drop constraint if exists envios_milosa_tamano;
alter table public.envios_milosa add constraint envios_milosa_tamano
  check (octet_length(datos::text)<=1000000 and length(folio)<=100) not valid;
update storage.buckets set file_size_limit=15728640, public=false where id='milosa-croquis';

-- 4. Tope diario de consultas de IA: 30 por vendedor y 100 en total.
create or replace function public.registrar_consulta_ia(p_correo text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  hoy date:=(now() at time zone 'America/Guatemala')::date;
begin
  perform pg_advisory_xact_lock(hashtext('registrar_consulta_ia'));
  if (select count(*) from public.consultas_ia_milosa where fecha=hoy and correo=p_correo)>=30
     or (select count(*) from public.consultas_ia_milosa where fecha=hoy)>=100 then
    return false;
  end if;
  insert into public.consultas_ia_milosa(correo) values(p_correo);
  return true;
end;
$$;
revoke all on function public.registrar_consulta_ia(text) from public, anon, authenticated;
grant execute on function public.registrar_consulta_ia(text) to service_role;

commit;
