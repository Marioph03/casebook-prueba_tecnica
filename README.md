# Casebook

**Tu despacho, en un solo lugar.**

Intelligent Legal Workspace

Casebook es un CRM jurídico en español desarrollado para la prueba técnica de Derecho Virtual. Reúne clientes, expedientes, documentos privados, actuaciones, tareas y agenda. La búsqueda global enlaza con las fichas del despacho. Casebook AI consulta fuentes documentales y propone tareas que requieren confirmación humana.

## Desarrollo local

1. Instala las dependencias con `npm ci`.
2. Usa la configuración local aprobada de Supabase y las credenciales de demostración existentes. Introduce únicamente datos ficticios.
3. Ejecuta `npm run dev` y abre [localhost:3000](http://localhost:3000).

```sh
npm run lint
npx tsc --noEmit
npm run build
```

La aplicación usa Next.js, TypeScript y Supabase. Los archivos de marca están en [public/brand](public/brand). El componente `BrandMark` selecciona la firma para cada fondo o el isotipo en espacios reducidos. La interfaz mantiene Geist Sans y la paleta Legal Premium.

## Compatibilidad técnica

El cambio de marca se aplica a la interfaz, los metadatos y los textos del asistente. Los siguientes nombres anteriores se conservan para mantener la compatibilidad con el entorno existente.

| Referencia | Motivo |
|---|---|
| Paquete npm `lexdesk`, archivo de bloqueo y repositorio remoto | Conservan la identidad técnica del proyecto y su historial. |
| Esquema `lexdesk_private`, funciones, políticas RLS, triggers y migraciones históricas | La base de datos y la autorización siguen usando los objetos instalados. Las actuaciones de IA muestran la marca actual en la interfaz y conservan el título registrado en la base. |
| Variables `LEXDESK_*` y configuración de Supabase y Vercel | Los entornos existentes siguen leyendo la misma configuración. El bucket, las claves de almacenamiento, las credenciales de demostración, las rutas y los dominios mantienen su valor. |
| Documentos ficticios y generador de la demo | Conservan el contenido original de los ejemplos, incluidos los encabezados históricos. |
| Base local de pruebas `lexdesk_search_test` | Su nombre actúa como comprobación de seguridad del script de pruebas. |

El cambio de marca no requiere migraciones. Véase [la documentación de Supabase](supabase/README.md) para el contexto de la base de datos.
