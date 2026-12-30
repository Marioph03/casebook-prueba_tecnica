# Casebook 1.0.0

**Intelligent Legal Workspace**

Desarrollé Casebook para la prueba técnica de Derecho Virtual. Reúne clientes, expedientes, documentos, tareas y agenda en un espacio de trabajo jurídico en español.

[Acceder a Casebook](https://lexdesk-gules.vercel.app)

## El problema

Cuando un cliente llama para saber cómo va su asunto, la respuesta suele estar repartida entre la ficha del cliente, un correo adjunto, una nota de la última reunión y la agenda. Localizar todo lleva tiempo, sobre todo si otra persona del despacho atendió la consulta anterior.

Organicé esa información alrededor del expediente. Desde su ficha se puede consultar el estado, revisar la última actuación, abrir un documento y ver qué queda pendiente. El dashboard ayuda a decidir qué atender primero y el buscador permite empezar por el dato que se tenga a mano.

## Funcionalidades

| Área | Qué permite hacer |
| --- | --- |
| Acceso y ajustes | Iniciar y cerrar sesión con Supabase Auth, actualizar el perfil y gestionar el correo, la contraseña y el tema visual. |
| Dashboard | Consultar indicadores del despacho, expedientes activos, tareas atrasadas, vencimientos próximos y reuniones. |
| Clientes y expedientes | Crear y editar fichas, archivar y restaurar clientes, gestionar el ciclo de vida de los expedientes y consultar sus registros relacionados. |
| Documentos | Incorporar, visualizar y descargar archivos privados, editar sus metadatos y asociarlos a un cliente y, cuando corresponda, a un expediente. |
| Lectura documental | Extraer e indexar texto de archivos PDF y TXT desde su ficha. Conservar la página de referencia en los fragmentos de PDF cuando está disponible. |
| Cronología | Registrar notas, llamadas y otras actuaciones manuales y consultar los eventos generados por cambios en el expediente y sus tareas. |
| Tareas y agenda | Organizar tareas, reuniones y fechas importantes con prioridad, estado, fecha y hora. Consultar las actuaciones programadas en una vista mensual. |
| Búsqueda global | Buscar clientes, expedientes y documentos por sus datos y encontrar coincidencias dentro del texto documental indexado. |
| Casebook AI | Consultar fuentes del despacho o de un expediente, abrir las referencias citadas y revisar, confirmar o descartar propuestas de tareas. |

## Recorrido de demostración

1. Busca **Daniel Romero Vidal** en la búsqueda global y abre su ficha de cliente.
2. En sus expedientes, entra en **Reclamación por despido** y revisa el estado del asunto y su cronología.
3. Abre la **comunicación de despido** desde los documentos asociados. Si está pendiente de lectura, pulsa **Analizar documento** para indexar el texto.
4. Desde el expediente, abre **Consultar con IA** y pregunta «¿Qué indemnización se ofrece en la comunicación de despido?».
5. En **Fuentes consultadas**, despliega el fragmento citado y abre el documento para contrastar la cifra con el original.
6. Pide «Crea una tarea para revisar la comunicación de despido con prioridad alta». Revisa la propuesta, pulsa **Confirmar creación** y comprueba que la tarea aparece en el expediente.

## Capturas

Las capturas muestran el despacho de demostración con datos ficticios.

### Dashboard

![Dashboard de Casebook con indicadores, tareas que requieren atención y próximas reuniones](docs/screenshots/dashboard.png)

### Expedientes

![Listado de expedientes de Casebook con filtros por estado y vista](docs/screenshots/expediente.png)

### Casebook AI con fuentes

![Casebook AI resume una reclamación de cantidades y muestra citas y fuentes consultadas](docs/screenshots/casebook-ai.png)

### Búsqueda global

![Buscador global de Casebook con filtros de clientes, expedientes y documentos](docs/screenshots/busqueda-global.png)

## Arquitectura

La aplicación reúne la interfaz y las operaciones de servidor con **Next.js** (App Router), **React** y **TypeScript**. Las páginas leen la sesión y los datos desde el servidor. Los formularios y controles interactivos usan componentes de cliente cuando necesitan estado local. **Tailwind CSS**, junto con la configuración de **shadcn/ui** y los componentes propios del espacio de trabajo, mantiene la presentación de formularios, listados y fichas.

**Supabase Auth** gestiona la identidad. **PostgreSQL** conserva los registros y aplica políticas de acceso, restricciones, funciones y triggers cerca de los datos. **Supabase Storage** guarda los archivos originales en un bucket privado. El servidor usa **PDF.js** para extraer texto de PDF y guarda los fragmentos en PostgreSQL, donde se pueden buscar e identificar por página.

**AI SDK** conecta el servidor con **Groq** y define la estructura esperada de las respuestas y propuestas. **Vercel** aloja la aplicación Next.js.

Elegí esta arquitectura para mantener el flujo de trabajo y sus comprobaciones de acceso en una sola aplicación. Aproveché la búsqueda de texto de PostgreSQL porque el volumen de la demostración permite recuperar y citar fragmentos desde la misma base que guarda los expedientes. Pedí respuestas estructuradas al modelo para poder validar las citas antes de mostrarlas.

```mermaid
flowchart LR
    Browser["Navegador"] --> App["Next.js en Vercel<br/>React y acciones de servidor"]
    App --> Auth["Supabase Auth<br/>Sesiones e identidad"]
    App --> DB["PostgreSQL en Supabase<br/>Registros, RLS e índice de texto"]
    App --> Storage["Supabase Storage<br/>Archivos privados"]
    App -- "Enlace firmado temporal" --> Browser
    Browser -. "Visualización y descarga" .-> Storage
    Storage -- "PDF y TXT" --> Extract["Extracción en servidor<br/>PDF.js y lector UTF-8"]
    Extract -- "Fragmentos indexados" --> DB
    App -- "Pregunta y fuentes recuperadas" --> Groq["Groq mediante AI SDK"]
    Groq -- "Respuesta estructurada" --> App
```

[El código de aplicación](src/app) agrupa rutas, formularios y acciones por módulo. [Los componentes del espacio de trabajo](src/components/workspace) reúnen la navegación y los elementos compartidos. [Las librerías de dominio](src/lib) concentran el acceso al despacho, la búsqueda, los modelos y los flujos de IA. El esquema y su evolución están en [las migraciones de Supabase](supabase/migrations), y las pruebas se ejecutan desde [los scripts del repositorio](scripts).

El paquete npm `lexdesk`, el esquema `lexdesk_private` y la variable `LEXDESK_AI_ENABLED` conservan sus identificadores históricos para mantener la compatibilidad con los entornos existentes.

## Cómo funciona Casebook AI

1. El servidor valida la sesión y busca dentro del despacho. Si se seleccionó un expediente, la consulta se acota a ese asunto. PostgreSQL recupera fragmentos de texto por relevancia. Según el ámbito y la pregunta, también se incorporan datos de la ficha, metadatos documentales y actuaciones abiertas.
2. El modelo recibe un conjunto acotado de fuentes. El servidor distingue los fragmentos de contenido indexado, los metadatos de archivo y los registros del CRM. Los textos recuperados se envían como datos y las instrucciones del asistente se mantienen separadas.
3. El servidor valida la estructura de la respuesta, comprueba que las citas literales aparecen en las fuentes recuperadas y exige que las cifras de cada afirmación estén presentes en sus citas. La interfaz enlaza a los registros y muestra la página y los avisos de indexación parcial cuando corresponden.
4. Si falta evidencia, el asistente indica que la información es insuficiente. Si el modelo encuentra fuentes contradictorias, puede mostrar las versiones con sus respectivas citas y dejar la discrepancia abierta.
5. Una solicitud de creación de tarea genera una propuesta cuando los datos son válidos. Si falta aclarar una fecha, el asistente puede pedirla. La tarea se crea cuando el usuario confirma la propuesta y se registra su procedencia en la auditoría y en la cronología.

PostgreSQL aplica límites diarios de **50 solicitudes por cuenta y despacho** y **150 por despacho**, según el día de Madrid. La cuota se reserva antes de llamar al proveedor. Un fallo posterior del proveedor puede consumir la solicitud reservada.

La validación de citas y cifras reduce el riesgo de respuestas sin respaldo. Una cita correcta puede acompañar una interpretación equivocada. Las respuestas requieren contraste con la fuente original y revisión jurídica profesional.

## Seguridad

- **Autenticación y aislamiento.** El acceso requiere una sesión válida, un perfil y exactamente una membresía activa. Las políticas de Row Level Security (RLS) limitan las filas accesibles a cada organización. Las consultas y las acciones de servidor usan también el ámbito del despacho.
- **Reglas de negocio.** El servidor valida entradas y PostgreSQL refuerza las transiciones, las relaciones y la protección de los metadatos de clientes archivados. Las operaciones sensibles usan comprobaciones de estado, control de versión o bloqueos según el flujo.
- **Documentos privados.** Los archivos se guardan en Supabase Storage y se sirven mediante enlaces firmados con una vigencia de cinco minutos. Para emitirlos, el servidor comprueba el acceso al registro. La finalización de la subida verifica el archivo y contempla los reintentos y el descarte concurrente.
- **Privilegios y trazabilidad.** Las claves de servicio y de Groq se leen en el servidor. Las RPC privilegiadas de IA tienen permisos restringidos. La confirmación de propuestas comprueba su titularidad y vigencia, admite reintentos sin duplicar la tarea y registra el resultado en auditoría y cronología.

## Calidad y validación

- **Pruebas automatizadas.** En la validación de `v1.0.0` pasaron **43 pruebas deterministas**, incluidas **20 evaluaciones de IA con proveedor simulado**. También pasaron ESLint, TypeScript y la compilación. En esa revisión, `npm audit --omit=dev` informó de cero vulnerabilidades.
- **Base de datos.** Las suites SQL se ejecutaron sobre una instancia temporal de PostgreSQL. Cubrieron el buscador, la instalación desde cero, el alta del despacho de demostración y controles de seguridad e integridad. Se verificaron **17 migraciones aplicadas** en Supabase y se abordaron los **ocho hallazgos** de la auditoría técnica.
- **Producción.** Realicé y confirmé **40 comprobaciones funcionales**. Entre ellas probé manualmente Casebook AI con Groq y fuentes ficticias. Estas comprobaciones son independientes de las evaluaciones automatizadas con proveedor simulado.

Como parte de la validación cualitativa de usabilidad, una abogada probó Casebook y completó **diez operaciones** en una segunda prueba informal.

## Uso de IA durante el desarrollo

Usé ChatGPT y Codex como apoyo para investigar, definir requisitos y valorar decisiones de arquitectura. También los utilicé para implementar y depurar funcionalidades, revisar el código, preparar la auditoría y generar pruebas de regresión. Definí el alcance, tomé las decisiones de producto y supervisé el trabajo.

## Instalación local

**Requisitos.** Git, Node.js 24, npm y Docker Desktop o un motor de contenedores compatible con Supabase CLI. Para la suite SQL se necesita además PostgreSQL local con `initdb`, `pg_ctl`, `psql` y la extensión `dblink` disponible.

```bash
git clone https://github.com/Marioph03/LexDesk.git
cd LexDesk
git switch --detach v1.0.0
npm ci
npx supabase start
```

1. Crea `.env.local` a partir de [`.env.example`](.env.example). Obtén la URL y las claves de la instancia **local** con `npx supabase status`. Configura `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. Para probar el asistente, configura también `GROQ_API_KEY`, revisa `GROQ_MODEL` y activa `LEXDESK_AI_ENABLED`. La plantilla deja la IA desactivada.
2. En un entorno vacío, `npx supabase start` aplica las migraciones versionadas en orden. Crea una cuenta ficticia en **Supabase Studio → Authentication → Users** y usa su UUID en [el script de inicialización](setup/demo-workspace.sql). Ejecútalo en la instancia local para crear el perfil, el despacho y la membresía. Consulta la [guía de Supabase](supabase/README.md) para el procedimiento y las redirecciones de correo.
3. Ejecuta `npm run dev`, abre [http://localhost:3000](http://localhost:3000) y accede con la cuenta local.

| Comando | Alcance |
| --- | --- |
| `npm test` | Pruebas deterministas del buscador, la integridad funcional y la IA simulada. |
| `npm run test:ai` | Solo el subconjunto de evaluaciones simuladas del asistente. |
| `npm run test:sql` | Suites SQL en un clúster desechable que escucha únicamente en `127.0.0.1`. |
| `npm run check` | ESLint, generación de tipos de Next.js, TypeScript y `npm test`. |
| `npm run build` | Compilación de producción. |
| `npm audit --omit=dev` | Consulta de avisos de seguridad de las dependencias de producción. |

En Windows, si los binarios de PostgreSQL están fuera del `PATH`, pasa su directorio al comando. Por ejemplo, `npm run test:sql -- --pg-bin "C:\Program Files\PostgreSQL\18\bin"`. Las suites automatizadas funcionan sin consumir cuota de Groq.

## Datos de demostración

Los datos y documentos de demostración son ficticios. El repositorio incluye [ejemplos de PDF y TXT](demo/documents) para practicar la carga, la indexación y la consulta de fuentes. Las credenciales de evaluación se proporcionan de forma privada junto con la entrega.

## Limitaciones actuales

- **Extracción.** La subida admite PDF y TXT de hasta 10 MiB. El lector procesa hasta 25 páginas de un PDF, 400.000 caracteres extraídos y 500 fragmentos por documento. Los PDF escaneados sin capa de texto requieren OCR, que queda pendiente. Los archivos protegidos o dañados pueden impedir la lectura. Los TXT deben estar en UTF-8.
- **Recuperación.** La búsqueda documental es textual y trabaja con un número acotado de fragmentos. Una cláusula relevante puede quedar fuera por la formulación de la consulta o por los límites de extracción.
- **Asistente.** Groq es un servicio externo y recibe la pregunta y los fragmentos seleccionados para responder. Su disponibilidad y la calidad de las respuestas dependen del proveedor y de la evidencia recuperada. La comprobación de citas no verifica la interpretación semántica completa.
- **Uso y seguridad.** La auditoría y las pruebas cubren el alcance de la demostración. Antes de tratar información jurídica real se requiere una evaluación adicional de seguridad, privacidad y tratamiento de datos.

## Próximas mejoras

Cerré el alcance de la entrega para priorizar la calidad de los flujos actuales. Este es el orden que propongo para ampliarlo de cara a una version final.

1. Centro inteligente de atención al cliente.
2. Seguimiento de documentación pendiente.
3. OCR para documentos escaneados.
4. Recordatorios y notificaciones.
5. Generación asistida de escritos jurídicos.
6. Portal del cliente.
7. Facturación.
8. Integraciones externas (Correo electronico, whatsapp...).

## Autor

**Mario Prada** · Prueba técnica de Derecho Virtual.
