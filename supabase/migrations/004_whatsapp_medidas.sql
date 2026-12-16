create extension if not exists pg_net;
-- Only the server-side queue worker may read outbound authorization headers.
revoke all on table net.http_request_queue from public, anon, authenticated;

create table public.avisos_medidas_milosa (
  folio text primary key references public.envios_milosa(folio),
  solicitud bigint,
  creado_en timestamptz not null default now()
);
alter table public.avisos_medidas_milosa enable row level security;
revoke all on public.avisos_medidas_milosa from public, anon, authenticated;

create function public.encolar_aviso_medidas_milosa() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  tel text;
  token_meta text;
  numero_empresa text;
  id_solicitud bigint;
  resultado text;
begin
  if new.datos->>'etapa' is distinct from 'cotizacion'
     or new.datos#>>'{fabricacion,estado}' is distinct from 'En fabricación'
     or old.datos#>>'{fabricacion,estado}'='En fabricación'
     or coalesce(jsonb_array_length(new.datos->'viguetas'),0)=0
     or nullif(new.datos#>>'{ordenCompra,folio}','') is null then
    return new;
  end if;
  tel:=btrim(coalesce(new.datos->>'telefono',''));
  if new.datos->>'whatsappAutorizadoPara' is distinct from tel or tel='' then
    resultado:='Sin autorización del cliente';
  elsif tel !~ '^(\+|00)?[0-9 ()-]+$' then
    resultado:='Revisar teléfono del cliente';
  else
    tel:=regexp_replace(regexp_replace(tel,'[^0-9]','','g'),'^00','');
    if length(tel)=8 and btrim(new.datos->>'telefono') !~ '^(\+|00)' then tel:='502'||tel; end if;
    if tel !~ '^[1-9][0-9]{8,14}$' or (left(tel,3)='502' and length(tel)<>11) then
      resultado:='Revisar teléfono del cliente';
    else
      select decrypted_secret into token_meta from vault.decrypted_secrets where name='MILOSA_WHATSAPP_TOKEN';
      select decrypted_secret into numero_empresa from vault.decrypted_secrets where name='MILOSA_WHATSAPP_PHONE_ID';
      if nullif(btrim(token_meta),'') is null or coalesce(numero_empresa,'') !~ '^[0-9]+$' then
        resultado:='Pendiente de conectar WhatsApp Business';
      else
        insert into public.avisos_medidas_milosa(folio) values(new.folio) on conflict do nothing;
        if not found then return new; end if;
        select net.http_post(
          url:='https://graph.facebook.com/v27.0/'||numero_empresa||'/messages',
          headers:=jsonb_build_object('Authorization','Bearer '||token_meta,'Content-Type','application/json'),
          body:=jsonb_build_object('messaging_product','whatsapp','to',tel,'type','template',
            'template',jsonb_build_object('name','milosa_medidas_registradas','language',jsonb_build_object('code','es'),
              'components',jsonb_build_array(jsonb_build_object('type','body','parameters',jsonb_build_array(
                jsonb_build_object('type','text','text',new.datos#>>'{ordenCompra,folio}')))))),
          timeout_milliseconds:=15000
        ) into id_solicitud;
        update public.avisos_medidas_milosa set solicitud=id_solicitud where folio=new.folio;
        resultado:='Solicitud de WhatsApp en cola';
      end if;
    end if;
  end if;
  new.datos:=jsonb_set(new.datos,'{fabricacion,avisoWhatsApp}',to_jsonb(resultado));
  return new;
exception when others then
  new.datos:=jsonb_set(new.datos,'{fabricacion,avisoWhatsApp}','"No se pudo programar el aviso"'::jsonb);
  return new;
end;
$$;
revoke all on function public.encolar_aviso_medidas_milosa() from public, anon, authenticated;
create trigger aviso_medidas_al_iniciar before update of datos on public.envios_milosa
for each row execute function public.encolar_aviso_medidas_milosa();
