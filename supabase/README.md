# Supabase en Casebook

Este directorio contiene la configuración de Supabase y las migraciones versionadas de Casebook. Las migraciones documentan cómo evolucionan el esquema, las políticas por fila y las funciones de la aplicación.

El esquema `lexdesk_private` y los identificadores históricos de la configuración se conservan para que la aplicación siga siendo compatible con la instancia existente. El cambio de marca no requiere ejecutar migraciones. Los archivos con secretos y el estado temporal de la CLI quedan fuera del repositorio.

## Inicializar una instancia vacía

1. Con un motor de contenedores local activo y las dependencias instaladas, ejecuta `npx supabase start` desde la raíz. El CLI prepara los servicios y aplica las migraciones de `supabase/migrations` en orden ascendente de nombre, desde el esquema inicial hasta la protección de clientes archivados. No repitas `supabase init` sobre el repositorio. El seed automático está desactivado porque la cuenta debe crearse primero mediante Auth. [Desarrollo local](https://supabase.com/docs/guides/local-development/cli/getting-started)
2. Consulta `npx supabase status` en tu terminal. Usa la URL y las claves de la instancia local en una copia privada de [`.env.example`](../.env.example). La clave publicable se usa en el navegador. `SUPABASE_SERVICE_ROLE_KEY` queda en el servidor y se requiere para finalizar subidas, indexar y ejecutar los flujos privilegiados de IA. Groq es opcional y queda desactivado por defecto.
3. En Supabase Studio, abre **Authentication → Users** y crea una cuenta con correo ficticio y una contraseña de prueba privada. Marca el correo como confirmado si Studio ofrece esa opción. Copia su UUID de Auth. En el editor SQL de **esa misma instancia local o de pruebas**, sustituye `<UUID_DE_AUTH>` en [el script de bootstrap](../setup/demo-workspace.sql) y ejecútalo como administrador. Crea un perfil, un despacho y una membresía administrativa activa. Casebook exige exactamente una membresía activa por cuenta en esta versión.
4. Arranca `npm run dev`, accede con la cuenta de demostración y usa los archivos ficticios de [demo/documents](../demo/documents) para la carga e indexación. Las migraciones ya crean el contenedor privado y sus políticas. El script de bootstrap no copia documentos ni crea contraseñas.

## Redirecciones de correo

En local, usa `http://127.0.0.1:3000` o `http://localhost:3000` de forma consistente. La configuración admite ambas rutas de confirmación de correo. En un entorno alojado aprobado, configura **Authentication → URL Configuration** con el origen HTTPS de esa aplicación como **Site URL** y añade la ruta exacta `https://<dominio>/ajustes/confirmar-correo` a **Redirect URLs**. Mantén el correo y la validación del enlace en el mismo navegador para completar el flujo PKCE. [Redirecciones de Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)

## Cuota y propuestas de Casebook AI

La migración `20261229120000_ai_security_hardening.sql` concentra los límites diarios en PostgreSQL. Son 150 solicitudes por despacho y 50 por cuenta dentro de ese despacho, según el día de Madrid. Antes de llamar al proveedor, el servidor reserva ambos consumos en la misma transacción. Los intentos válidos pueden consumir cuota aunque el proveedor falle después. El contador del despacho conserva los consumos previos. El individual empieza con la migración.

El servidor registra los borradores que ha recibido y validado del proveedor. El usuario conserva la confirmación y el descarte. Los borradores que estaban pendientes al aplicar la migración quedan descartados. Si hacían falta, se pueden generar de nuevo desde el asistente.

La prueba [test-ai-security.sql](../scripts/test-ai-security.sql) requiere una base desechable y vacía llamada `casebook_ai_security_test`, por TCP en `127.0.0.1`, con PostgreSQL y la extensión disponible `dblink`. Ejecútala con `psql -f scripts/test-ai-security.sql` sobre esa base. Para verificar solo la instalación desde cero, añade `-v fresh_install=1`. Usa una base vacía para cada modo.
