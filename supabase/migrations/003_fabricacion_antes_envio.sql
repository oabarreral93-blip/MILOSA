create function public.validar_salida_fabrica_milosa() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.datos->>'etapa'='cotizacion' and new.datos->>'etapa' is distinct from 'cotizacion' then
    if old.datos->'fabricacion'->>'estado' is distinct from 'Terminada'
       or new.datos->'viguetas' is distinct from old.datos->'viguetas' then
      raise exception 'Confirma la fabricación de las viguetas antes de registrar el envío.';
    end if;
  end if;
  return new;
end;
$$;
create trigger validar_salida_fabrica before update of datos on public.envios_milosa
for each row execute function public.validar_salida_fabrica_milosa();
