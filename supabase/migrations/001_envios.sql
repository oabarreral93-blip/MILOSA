begin;
create table public.vendedores_milosa (
  correo text primary key check (correo = lower(correo))
);
alter table public.vendedores_milosa enable row level security;
revoke all on public.vendedores_milosa from anon, authenticated;
grant select on public.vendedores_milosa to authenticated;
create policy consultar_membresia on public.vendedores_milosa
  for select to authenticated using (correo = lower((select auth.jwt())->>'email'));

create table public.envios_milosa (
  folio text primary key,
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  creado_por uuid not null,
  actualizado_por uuid not null,
  revision bigint not null,
  actualizado_en timestamptz not null
);
create function public.marcar_envio_milosa() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_por := auth.uid();
    new.revision := 1;
  else
    new.creado_por := old.creado_por;
    new.revision := old.revision + 1;
  end if;
  new.actualizado_por := auth.uid();
  new.actualizado_en := now();
  return new;
end;
$$;
create trigger registrar_vendedor before insert or update on public.envios_milosa
  for each row execute function public.marcar_envio_milosa();
alter table public.envios_milosa enable row level security;
revoke all on public.envios_milosa from anon, authenticated;
grant select, insert(folio, datos), update(datos) on public.envios_milosa to authenticated;
create policy envios_del_equipo on public.envios_milosa for all to authenticated
  using (exists(select 1 from public.vendedores_milosa v where v.correo = lower((select auth.jwt())->>'email') and (select auth.uid()) is not null))
  with check (exists(select 1 from public.vendedores_milosa v where v.correo = lower((select auth.jwt())->>'email') and (select auth.uid()) is not null));

insert into storage.buckets(id,name,public,allowed_mime_types)
values ('milosa-croquis','milosa-croquis',false,array['image/jpeg','image/png','image/webp']);
create policy consultar_croquis_milosa on storage.objects for select to authenticated
  using (bucket_id='milosa-croquis' and exists(select 1 from public.vendedores_milosa v where v.correo = lower((select auth.jwt())->>'email') and (select auth.uid()) is not null));
create policy cargar_croquis_milosa on storage.objects for insert to authenticated
  with check (bucket_id='milosa-croquis' and exists(select 1 from public.vendedores_milosa v where v.correo = lower((select auth.jwt())->>'email') and (select auth.uid()) is not null));
insert into public.vendedores_milosa(correo) values ('oabarreral93@gmail.com');
commit;
