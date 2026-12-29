# Casebook

**Tu despacho, en un solo lugar.**

Intelligent Legal Workspace

Casebook es un CRM jurídico en español desarrollado para la prueba técnica de Derecho Virtual. Reúne clientes, expedientes, documentos privados, actuaciones, tareas y agenda. La búsqueda global enlaza con las fichas del despacho. Casebook AI consulta fuentes documentales y propone tareas que requieren confirmación humana.

## Desarrollo local

1. Instala las dependencias con `npm ci`.
2. Copia `.env.example` a `.env.local` y sigue la [guía técnica de Supabase](supabase/README.md) para arrancar la instancia y crear la cuenta de demostración.
3. Ejecuta `npm run dev` y abre [localhost:3000](http://localhost:3000).

```sh
npm run check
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

## Pruebas

| Comando | Alcance |
|---|---|
| `npm test` | Buscador, integridad funcional y asistente con proveedor simulado. No requiere servicios externos. |
| `npm run test:ai` | Solo los casos de evaluación simulada del asistente. |
| `npm run test:sql` | Buscador, cadena de migraciones desde cero, bootstrap, seguridad de IA e integridad en PostgreSQL temporal. |
| `npm run check` | ESLint, generación de tipos de Next.js, TypeScript y pruebas deterministas. |

Las pruebas SQL requieren PostgreSQL con `initdb`, `pg_ctl`, `psql` y la extensión disponible `dblink`. El comando crea su propio clúster en un directorio temporal, escucha solo en `127.0.0.1` y lo detiene al terminar. No acepta una URL ni reutiliza la configuración de Supabase o una conexión de PostgreSQL existente. En Windows, si los binarios no están en PATH, usa `npm run test:sql -- --pg-bin "C:\Program Files\PostgreSQL\18\bin"`.

Las pruebas de IA simulan las respuestas de Groq y comprueban el tratamiento de citas, cifras, ausencia de datos y propuestas inválidas, entre otros casos. Las citas literales y las comprobaciones estructurales ayudan a filtrar respuestas, pero no demuestran que toda afirmación sea cierta ni que el modelo real resista instrucciones incrustadas. Para evaluarlo en vivo, solicita autorización de cuota y usa una instancia de pruebas con los documentos ficticios de `demo/documents`. Contrasta cada respuesta con sus fuentes y registra por separado los aciertos y fallos. Ningún comando de pruebas llama a Groq.
