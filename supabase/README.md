# Supabase en Casebook

Este directorio contiene la configuración de Supabase y las migraciones versionadas de Casebook. Las migraciones documentan cómo evolucionan el esquema, las políticas por fila y las funciones de la aplicación.

El esquema `lexdesk_private` y los identificadores históricos de la configuración se conservan para que la aplicación siga siendo compatible con la instancia existente. El cambio de marca no requiere ejecutar migraciones. Los archivos con secretos y el estado temporal de la CLI quedan fuera del repositorio.
