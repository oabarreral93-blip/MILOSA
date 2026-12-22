// Captcha del acceso (Cloudflare Turnstile). La clave de sitio es pública; la secreta va solo en Supabase.
// Con claveCaptcha vacía el acceso funciona sin captcha.
const claveCaptcha='';
let respuestaCaptcha='',widgetCaptcha=null;
function reiniciarCaptcha(){
  respuestaCaptcha='';
  if(widgetCaptcha!==null)turnstile.reset(widgetCaptcha);
}
// Datos que Supabase espera junto a la solicitud del código.
function datosCaptcha(){
  if(!claveCaptcha)return {};
  if(!respuestaCaptcha)throw Error('Espera a que termine la verificación de seguridad e intenta de nuevo. Si no aparece, recarga la página.');
  return {gotrue_meta_security:{captcha_token:respuestaCaptcha}};
}
if(claveCaptcha){
  const guion=document.createElement('script');
  guion.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  guion.onload=()=>{
    widgetCaptcha=turnstile.render('#captcha',{sitekey:claveCaptcha,language:'es',size:'flexible',
      callback:t=>{respuestaCaptcha=t},'expired-callback':reiniciarCaptcha,'error-callback':()=>{respuestaCaptcha=''}});
  };
  guion.onerror=()=>{by('auth-msg').textContent='No se pudo cargar la verificación de seguridad. Revisa tu conexión y recarga la página.'};
  document.head.append(guion);
}
