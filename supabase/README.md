# Supabase en Casebook

Este directorio contiene la configuración de Supabase y las migraciones versionadas de Casebook. Las migraciones documentan cómo evolucionan el esquema, las políticas por fila y las funciones de la aplicación.

El esquema `lexdesk_private` y los identificadores históricos de la configuración se conservan para que la aplicación siga siendo compatible con la instancia existente. El cambio de marca no requiere ejecutar migraciones. Los archivos con secretos y el estado temporal de la CLI quedan fuera del repositorio.

## Cuota y propuestas de Casebook AI

La migración `20261229120000_ai_security_hardening.sql` concentra los límites diarios en PostgreSQL. Son 150 solicitudes por despacho y 50 por cuenta dentro de ese despacho, según el día de Madrid. Antes de llamar al proveedor, el servidor reserva ambos consumos en la misma transacción. Los intentos válidos pueden consumir cuota aunque el proveedor falle después. El contador del despacho conserva los consumos previos. El individual empieza con la migración.

El servidor registra los borradores que ha recibido y validado del proveedor. El usuario conserva la confirmación y el descarte. Los borradores que estaban pendientes al aplicar la migración quedan descartados. Si hacían falta, se pueden generar de nuevo desde el asistente.

La prueba [test-ai-security.sql](../scripts/test-ai-security.sql) requiere una base desechable y vacía llamada `casebook_ai_security_test`, por TCP en `127.0.0.1`, con PostgreSQL y la extensión disponible `dblink`. Ejecútala con `psql -f scripts/test-ai-security.sql` sobre esa base. Para verificar solo la instalación desde cero, añade `-v fresh_install=1`. Usa una base vacía para cada modo.
