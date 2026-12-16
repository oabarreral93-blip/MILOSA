// Webhook de WhatsApp Business (Meta Cloud API).
// Cuando el jefe de planta escribe, por ejemplo, "OF-38487440 lista",
// la orden de fabricación pasa a "Terminada" y se le responde con una confirmación.
//
// Secretos de la función (Supabase → Edge Functions → Secrets):
//   WHATSAPP_VERIFY_TOKEN   texto que inventas y repites en Meta al configurar el webhook
//   META_APP_SECRET         "App secret" de la app de Meta (verifica que el aviso viene de Meta)
//   MILOSA_WHATSAPP_TOKEN   token permanente de WhatsApp Cloud API
//   MILOSA_WHATSAPP_PHONE_ID  "Phone number ID" del número de MI LOSA
//   MILOSA_JEFE_PLANTA      teléfono(s) autorizados, con código de país, separados por coma (ej. 50257882291)
// Desplegar sin verificación JWT: supabase functions deploy whatsapp-planta --no-verify-jwt

const env = (k: string) => Deno.env.get(k) ?? "";
const soloDigitos = (s: string) => s.replace(/\D/g, "");

async function firmaValida(cuerpo: string, firma: string | null) {
  const secreto = env("META_APP_SECRET");
  if (!secreto || !firma?.startsWith("sha256=")) return false;
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(cuerpo)));
  const esperado = "sha256=" + [...mac].map(b => b.toString(16).padStart(2, "0")).join("");
  if (esperado.length !== firma.length) return false;
  let diff = 0;
  for (let i = 0; i < esperado.length; i++) diff |= esperado.charCodeAt(i) ^ firma.charCodeAt(i);
  return diff === 0;
}

async function responder(para: string, texto: string) {
  const token = env("MILOSA_WHATSAPP_TOKEN"), telefono = env("MILOSA_WHATSAPP_PHONE_ID");
  if (!token || !telefono) return;
  await fetch(`https://graph.facebook.com/v23.0/${telefono}/messages`, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: para, type: "text", text: { body: texto } }),
  }).catch(() => {});
}

async function marcarLista(folio: string, telefono: string): Promise<string> {
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/fabricacion_lista_whatsapp", {
    method: "POST",
    headers: { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ p_folio: folio, p_telefono: telefono }),
  });
  return r.ok ? await r.json() : "error";
}

const respuestas: Record<string, (of: string) => string> = {
  ok: of => `✅ Listo. La orden ${of} quedó como *Terminada* en MI LOSA y ya se puede preparar el envío. ¡Gracias!`,
  ya_terminada: of => `ℹ️ La orden ${of} ya estaba marcada como terminada.`,
  pendiente_medidas: of => `⚠️ La orden ${of} todavía no tiene medidas cargadas. No cambié su estado.`,
  sin_fabricacion: of => `⚠️ La orden ${of} no está en fabricación. No cambié su estado.`,
  no_existe: of => `❓ No encontré la orden ${of}. Revisa el número y vuelve a escribir, por ejemplo: OF-38487440 lista`,
  error: of => `⚠️ No pude actualizar la orden ${of}. Avísale a la oficina.`,
};

Deno.serve(async req => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && env("WHATSAPP_VERIFY_TOKEN") &&
      url.searchParams.get("hub.verify_token") === env("WHATSAPP_VERIFY_TOKEN");
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("", { status: 403 });
  }
  if (req.method !== "POST") return new Response("", { status: 405 });

  const cuerpo = await req.text();
  if (!(await firmaValida(cuerpo, req.headers.get("x-hub-signature-256")))) return new Response("", { status: 401 });

  const autorizados = new Set(env("MILOSA_JEFE_PLANTA").split(",").map(soloDigitos).filter(Boolean));
  let datos: any;
  try { datos = JSON.parse(cuerpo); } catch { return new Response("", { status: 400 }); }

  for (const entrada of datos?.entry ?? []) {
    for (const cambio of entrada?.changes ?? []) {
      for (const m of cambio?.value?.messages ?? []) {
        if (m?.type !== "text") continue;
        const de = soloDigitos(String(m.from ?? ""));
        if (!autorizados.has(de)) continue;
        const texto = String(m.text?.body ?? "");
        const of = texto.match(/\bOF[\s-]*([A-Za-z0-9][A-Za-z0-9-]*)/i);
        if (!of) continue;
        if (!/\b(lista|listo|listas|listos|terminad[ao]s?|fabricad[ao]s?)\b/i.test(texto)) {
          await responder(de, `Para marcar la orden como terminada escribe, por ejemplo: OF-${of[1]} lista`);
          continue;
        }
        const resultado = await marcarLista(of[1], de);
        await responder(de, (respuestas[resultado] ?? respuestas.error)("OF-" + of[1]));
      }
    }
  }
  return new Response("ok");
});
