# MI LOSA
Copia del código fuente de la versión 52. Para continuar en Claude Code, descomprime el ZIP y abre la carpeta MI-LOSA como proyecto.

## Ejecutar la web
Desde esa carpeta ejecuta `python -m http.server 8000 --directory dist` y abre http://localhost:8000. La web es estática. Para publicarla en otro alojamiento, usa dist como directorio público.

## Supabase
La aplicación apunta al proyecto jrrfdttwwwuwfiduyimn. Si lo conservas, seguirás usando la base de datos, los usuarios y los archivos de respaldo que ya están allí. Las pruebas que guardes desde la copia local usarán esa misma base. Para pruebas aisladas, usa otro proyecto y cambia la configuración de conexión.

Las migraciones SQL están en supabase/migrations y la función de estimación de áreas en supabase/functions/area-croquis. Para conservar el proyecto existente no necesitas ejecutar las migraciones de nuevo. Los registros, las imágenes privadas, las credenciales SMTP y las claves secretas no forman parte del ZIP. El acceso por correo depende del SMTP configurado en Supabase. La estimación de áreas usa OPENAI_API_KEY en la función de servidor. Abrir el proyecto con Claude no cambia ese proveedor.

Los recordatorios ejecutados desde ChatGPT se administran por separado del código web.
