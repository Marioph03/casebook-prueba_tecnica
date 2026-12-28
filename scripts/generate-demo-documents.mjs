// Genera los textos ficticios que se usan para demostrar la carga y lectura de documentos. Se puede
// ejecutar desde la raíz del proyecto y escribe en demo/documents.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const directory = "demo/documents";

mkdirSync(directory, { recursive: true });

// Cada entrada conserva el nombre del archivo y el texto que aparecerá en el documento ficticio.
const documents = [
  {
    filename: "01-comunicacion-despido.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

COMUNICACIÓN DE DESPIDO

Trabajador: Daniel Romero Vidal
Empresa: Servicios Prisma Demo SL
Fecha de comunicación: 10/12/2026
Fecha de efectos: 15/12/2026

La empresa comunica la extinción de la relación
laboral alegando causas organizativas.

Antigüedad: 01/03/2021.
Salario bruto mensual: 1.850 euros.
Indemnización ofrecida: 6.400 euros.

Documento inventado para pruebas de software.
Sin validez jurídica.`,
  },
  {
    filename: "02-notas-reunion-laboral.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

NOTAS DE REUNIÓN

Cliente: Daniel Romero Vidal
Fecha: 22/12/2026

El cliente manifiesta su desacuerdo con el despido.
Se ha recibido la comunicación de la empresa.

Documentación pendiente:
- Tres últimas nóminas.
- Contrato de trabajo.
- Informe de vida laboral.

Próxima reunión: 29/12/2026 a las 10:30.

Actuación pendiente: revisar la documentación
antes de valorar las opciones del cliente.

Sin validez jurídica.`,
  },
  {
    filename: "03-reclamacion-cantidades.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

RECLAMACIÓN DE CANTIDADES

Cliente: Daniel Romero Vidal.

Importes comunicados por el cliente:
Horas extraordinarias: 780 euros.
Complementos pendientes: 420 euros.

Total reclamado: 1.200 euros.

Pendiente de contrastar con las nóminas.

Sin validez jurídica.`,
  },
  {
    filename: "04-contrato-servicios.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

CONTRATO DE PRESTACIÓN DE SERVICIOS

Cliente: Alicia Robles Vega.
Proveedor: Soluciones Delta Demo SL.

Fecha de firma: 05/09/2026.
Importe total: 3.600 euros.
Anticipo abonado: 1.800 euros.
Fecha de entrega acordada: 30/11/2026.

El cliente comunica que el servicio no ha sido
entregado en la fecha acordada.

Sin validez jurídica.`,
  },
  {
    filename: "05-requerimiento-contractual.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

BORRADOR DE REQUERIMIENTO

Cliente: Alicia Robles Vega.
Fecha: 21/12/2026.

Se solicita al proveedor una explicación
sobre el incumplimiento de la entrega.

El cliente desea recuperar el anticipo
de 1.800 euros si no se completa el servicio.

Estado: pendiente de revisión por el abogado.

Sin validez jurídica.`,
  },
  {
    filename: "06-informe-danos.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

INFORME PRELIMINAR DE DAÑOS

Cliente: Marta Serrano Luna.
Fecha del incidente: 12/11/2026.

Daños materiales estimados: 2.450 euros.

Se encuentra pendiente la recepción de un
presupuesto definitivo de reparación.

Sin validez jurídica.`,
  },
  {
    filename: "07-contrato-arrendamiento.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

CONTRATO DE ARRENDAMIENTO

Cliente: Pablo Montes Ríos.
Renta mensual: 750 euros.
Duración pactada: 12 meses.
Fianza pactada: 750 euros.

Inicio: 01/01/2027.

Sin validez jurídica.`,
  },
  {
    filename: "08-factura-impagada.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

FACTURA DEMO F-2026-014

Emisor: Horizonte Azul Demo SL.
Destinatario: Distribuciones Órbita Demo SL.

Fecha de emisión: 01/10/2026.
Vencimiento: 30/11/2026.
Importe total: 4.850 euros.

Estado: pendiente de pago.

Sin validez fiscal ni jurídica.`,
  },
  {
    filename: "09-comunicacion-deuda.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

COMUNICACIÓN SOBRE FACTURA IMPAGADA

Cliente: Horizonte Azul Demo SL.
Fecha: 18/12/2026.

El destinatario reconoce haber recibido
la factura F-2026-014.

No consta justificante de pago.
Importe pendiente: 4.850 euros.

Sin validez jurídica.`,
  },
  {
    filename: "10-contrato-comercial.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

BORRADOR DE CONTRATO COMERCIAL

Cliente: Nexo Comercial Demo SL.

Duración propuesta: 24 meses.
Importe mensual: 1.250 euros.
Preaviso contractual propuesto: 60 días.

Pendiente de revisión de las cláusulas
de resolución y confidencialidad.

Sin validez jurídica.`,
  },
  {
    filename: "11-notificacion-administrativa.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

NOTIFICACIÓN ADMINISTRATIVA SIMULADA

Interesada: Alicia Robles Vega.
Referencia: ADM-DEMO-2026-025.
Fecha de notificación: 19/12/2026.

Importe comunicado: 350 euros.

Pendiente de revisión de antecedentes
y valoración por el abogado.

No contiene plazos procesales calculados.

Sin validez jurídica.`,
  },
  {
    filename: "12-ficha-horizonte.txt",
    content: `DOCUMENTO FICTICIO - DEMOSTRACIÓN LEXDESK

FICHA CORPORATIVA

Razón social: Horizonte Azul Demo SL.
Actividad: servicios comerciales.
Contacto: horizonte@example.com.

Preferencia de comunicación: correo electrónico.

Empresa inventada para la demostración.
Sin validez jurídica.`,
  },
];

// Cada documento se escribe en UTF-8 para conservar tildes y otros caracteres del texto.
for (const document of documents) {
  writeFileSync(
    join(directory, document.filename),
    document.content,
    "utf8",
  );

  console.log(`Creado: ${document.filename}`);
}

console.log(
  `\n${documents.length} documentos ficticios generados.`,
);