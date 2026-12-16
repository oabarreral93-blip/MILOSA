-- Permite que el jefe de planta marque una orden de fabricación como "Terminada"
-- respondiendo por WhatsApp (función whatsapp-planta).
begin;

-- Las actualizaciones hechas por el servidor (sin usuario) conservan el último editor.
create or replace function public.marcar_envio_milosa() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_por := auth.uid();
    new.revision := 1;
    new.actualizado_por := auth.uid();
  else
    new.creado_por := old.creado_por;
    new.revision := old.revision + 1;
    new.actualizado_por := coalesce(auth.uid(), old.actualizado_por);
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

create function public.fabricacion_lista_whatsapp(p_folio text, p_telefono text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  estado text;
begin
  select datos into d from public.envios_milosa where folio = p_folio for update;
  if not found then return 'no_existe'; end if;
  estado := d#>>'{fabricacion,estado}';
  if d->>'etapa' is distinct from 'cotizacion' or estado is null then return 'sin_fabricacion'; end if;
  if estado = 'Terminada' then return 'ya_terminada'; end if;
  if estado <> 'En fabricación' then return 'pendiente_medidas'; end if;
  update public.envios_milosa
     set datos = jsonb_set(datos, '{fabricacion}', coalesce(datos->'fabricacion', '{}'::jsonb) || jsonb_build_object(
       'estado', 'Terminada',
       'fin', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
       'terminadaPor', 'WhatsApp de planta (' || p_telefono || ')'))
   where folio = p_folio;
  return 'ok';
end;
$$;
revoke all on function public.fabricacion_lista_whatsapp(text, text) from public, anon, authenticated;
grant execute on function public.fabricacion_lista_whatsapp(text, text) to service_role;

commit;
