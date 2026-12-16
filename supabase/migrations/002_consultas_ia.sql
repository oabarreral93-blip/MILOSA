create table public.consultas_ia_milosa (
  id uuid primary key default gen_random_uuid(),
  correo text not null,
  fecha date not null default ((now() at time zone 'America/Guatemala')::date)
);
create index consultas_ia_milosa_fecha_correo on public.consultas_ia_milosa(fecha, correo);
alter table public.consultas_ia_milosa enable row level security;
revoke all on public.consultas_ia_milosa from public, anon, authenticated;
grant insert(correo) on public.consultas_ia_milosa to service_role;
grant select(correo, fecha) on public.consultas_ia_milosa to authenticated;
create policy reporte_equipo on public.consultas_ia_milosa for select to authenticated
using (exists (select 1 from public.vendedores_milosa where correo=lower((select auth.jwt())->>'email') and (select auth.uid()) is not null));
create function public.reporte_consultas_ia(desde date, hasta date)
returns table(correo text, consultas bigint) language sql stable security invoker set search_path='' as $$
  select c.correo,count(c.correo) from public.consultas_ia_milosa c
  where (desde is null or c.fecha >= desde) and (hasta is null or c.fecha <= hasta)
  group by c.correo order by count(c.correo) desc,c.correo;
$$;
revoke all on function public.reporte_consultas_ia(date,date) from public, anon;
grant execute on function public.reporte_consultas_ia(date,date) to authenticated;
