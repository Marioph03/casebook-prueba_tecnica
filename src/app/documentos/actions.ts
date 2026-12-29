// Gestiona la incorporación de documentos y el acceso a sus archivos privados. Separa la reserva, la
// verificación del binario y las operaciones sobre metadatos.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { createAdminClient } from "@/lib/supabase/admin";



import {
  MAX_DOCUMENT_SIZE,
  ALLOWED_MIME_TYPES,
  getDocumentFilename,
} from "@/lib/documents/model";

import {
  validateDocumentBytes,
  type DocumentMimeType,
} from "@/lib/documents/validation";

const BUCKET = "legal-documents";

// El servidor define qué cliente, expediente, categoría, tipo de archivo y tamaño admite una reserva.
const reservationSchema = z.object({
  client_id: z.string().uuid(),

  case_id: z.string().uuid().nullable(),

  display_name: z.string()
    .trim()
    .min(1)
    .max(180),

  category: z.enum([
    "contract",
    "communication",
    "identification",
    "ruling",
    "pleading",
    "evidence",
    "other",
  ]),

  description: z.string()
    .trim()
    .max(2000),

  document_date: z.iso.date().nullable(),

  mime_type: z.enum(ALLOWED_MIME_TYPES),

  size_bytes: z.number()
    .int()
    .min(1)
    .max(MAX_DOCUMENT_SIZE),
});

type ReservationResult =
  | {
      success: true;
      id: string;
      storageKey: string;
    }
  | {
      success: false;
      error: string;
    };

type FinalizationResult =
  | {
      success: true;
      id: string;
      duplicate: boolean;
    }
  | {
      success: false;
      error: string;
    };

// Prepara la fila pendiente y devuelve la ubicación privada en la que el navegador debe subir el
// archivo.
export async function reserveDocument(
  input: unknown
): Promise<ReservationResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = reservationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Revisa los datos del documento.",
    };
  }

  const data = parsed.data;

  const { data: client, error: clientError } =
    await supabase
      .from("clients")
      .select("id, archived_at")
      .eq("org_id", workspace.orgId)
      .eq("id", data.client_id)
      .maybeSingle();

  if (
    clientError ||
    !client ||
    client.archived_at
  ) {
    return {
      success: false,
      error: "El cliente seleccionado no está disponible.",
    };
  }

  if (data.case_id) {
    const { data: item, error: caseError } =
      await supabase
        .from("cases")
        .select("id, status, archived_at")
        .eq("org_id", workspace.orgId)
        .eq("client_id", data.client_id)
        .eq("id", data.case_id)
        .maybeSingle();

    if (
      caseError ||
      !item ||
      item.archived_at ||
      item.status === "closed"
    ) {
      return {
        success: false,
        error: "El expediente no admite documentos.",
      };
    }
  }

  const { data: reservation, error } =
    await supabase
      .from("documents")
      .insert({
        org_id: workspace.orgId,
        client_id: data.client_id,
        case_id: data.case_id,
        display_name: data.display_name,
        category: data.category,
        description: data.description || null,
        document_date: data.document_date,
        mime_type: data.mime_type,
        size_bytes: data.size_bytes,
      })
      .select("id, storage_key")
      .single();

  if (error || !reservation) {
    return {
      success: false,
      error: "No se pudo reservar el documento.",
    };
  }

  revalidatePath("/documentos");

  return {
    success: true,
    id: reservation.id,
    storageKey: reservation.storage_key,
  };
}

// Vuelve a descargar el binario, lo verifica y consolida la reserva. Una reserva ya finalizada puede
// volver a consultarse sin duplicar la carga.
export async function finalizeDocument(
  id: string
): Promise<FinalizationResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (!z.string().uuid().safeParse(id).success) {
    return {
      success: false,
      error: "Identificador de documento no válido.",
    };
  }

  const { data: document, error: readError } =
    await supabase
      .from("documents")
      .select(`
        id,
        org_id,
        client_id,
        case_id,
        created_by,
        storage_key,
        storage_status,
        mime_type,
        size_bytes
      `)
      .eq("id", id)
      .eq("org_id", workspace.orgId)
      .eq("created_by", workspace.userId)
      .maybeSingle();

  if (readError || !document) {
    return {
      success: false,
      error: "No se encontró la reserva del documento.",
    };
  }

  if (document.storage_status === "stored") {
    return {
      success: true,
      id,
      duplicate: false,
    };
  }

  if (document.storage_status !== "pending") {
    return {
      success: false,
      error: "La reserva ya no está disponible.",
    };
  }

  // La descarga utiliza los permisos del usuario.
  const { data: file, error: downloadError } =
    await supabase.storage
      .from(BUCKET)
      .download(document.storage_key);

  if (downloadError || !file) {
    return {
      success: false,
      error: "No se encontró el archivo en el almacenamiento.",
    };
  }

  const bytes = new Uint8Array(
    await file.arrayBuffer()
  );

  const validation = validateDocumentBytes(
    bytes,
    document.mime_type as DocumentMimeType,
    document.size_bytes
  );

  const admin = createAdminClient();

  // Volver a comprobar la membresía antes de elevar permisos.
  const { data: membership, error: membershipError } =
    await supabase
      .from("memberships")
      .select("user_id")
      .eq("org_id", workspace.orgId)
      .eq("user_id", workspace.userId)
      .eq("active", true)
      .maybeSingle();

  if (membershipError || !membership) {
    return {
      success: false,
      error: "Ya no tienes acceso al despacho.",
    };
  }

  if (!validation.valid) {
    await discardPendingDocument(admin, document);
    revalidatePath("/documentos");

    return {
      success: false,
      error: validation.error,
    };
  }

  // Detectar archivos idénticos del mismo cliente.
  const { data: duplicates, error: duplicateError } =
    await supabase
      .from("documents")
      .select("id")
      .eq("org_id", workspace.orgId)
      .eq("client_id", document.client_id)
      .eq("sha256", validation.sha256)
      .eq("storage_status", "stored")
      .neq("id", id)
      .limit(1);

  // Una coincidencia de huella dentro del cliente se comunica al usuario. Los trámites de carga
  // conservan su propio identificador.
  const duplicate =
    !duplicateError &&
    Boolean(duplicates?.length);

  const { data: updated, error: updateError } =
    await admin
      .from("documents")
      .update({
        sha256: validation.sha256,
        storage_status: "stored",
      })
      .eq("id", id)
      .eq("org_id", workspace.orgId)
      .eq("created_by", workspace.userId)
      .eq("storage_key", document.storage_key)
      .eq("storage_status", "pending")
      .select("id")
      .maybeSingle();

  if (!updateError && !updated) {
    // Otra petición pudo guardar el archivo mientras comprobábamos sus bytes. Volvemos a leer
    // con los permisos del usuario y solo aceptamos la misma reserva y huella.
    const { data: stored, error: storedError } = await supabase
      .from("documents")
      .select("id")
      .eq("id", id)
      .eq("org_id", workspace.orgId)
      .eq("created_by", workspace.userId)
      .eq("storage_key", document.storage_key)
      .eq("mime_type", document.mime_type)
      .eq("size_bytes", document.size_bytes)
      .eq("sha256", validation.sha256)
      .eq("storage_status", "stored")
      .maybeSingle();

    if (!storedError && stored) return { success: true, id, duplicate };
  }

  if (updateError || !updated) {
    return {
      success: false,
      error: "No se pudo finalizar el documento. Comprueba que el cliente y el expediente siguen disponibles.",
    };
  }

  revalidatePath("/");
  revalidatePath("/documentos");
  revalidatePath(`/clientes/${document.client_id}`);

  if (document.case_id) {
    revalidatePath(
      `/expedientes/${document.case_id}`
    );
  }

  return {
    success: true,
    id,
    duplicate,
  };
}

// Solo la petición que cambia la reserva de pendiente a error puede limpiar el archivo.
// La base impide que una reserva fallida pase a almacenada.
async function discardPendingDocument(
  admin: ReturnType<typeof createAdminClient>,
  document: { id: string; org_id: string; created_by: string; storage_key: string },
) {
  const { data: failed, error } = await admin
    .from("documents")
    .update({ storage_status: "error" })
    .eq("id", document.id)
    .eq("org_id", document.org_id)
    .eq("created_by", document.created_by)
    .eq("storage_key", document.storage_key)
    .eq("storage_status", "pending")
    .select("id")
    .maybeSingle();

  if (!error && failed) {
    await admin.storage.from(BUCKET).remove([document.storage_key]);
  }
}

// Resuelve una carga abandonada o fallida y limpia el objeto asociado cuando la reserva se pudo marcar
// como fallida.
export async function failDocumentUpload(
  id: string
): Promise<void> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (!z.string().uuid().safeParse(id).success) {
    return;
  }

  const { data: document } = await supabase
    .from("documents")
    .select("id, org_id, created_by, storage_key")
    .eq("id", id)
    .eq("org_id", workspace.orgId)
    .eq("created_by", workspace.userId)
    .eq("storage_status", "pending")
    .maybeSingle();

  if (!document) {
    return;
  }

  await discardPendingDocument(createAdminClient(), document);
  revalidatePath("/documentos");
}

const metadataSchema = z.object({
  display_name: z.string().trim().min(1).max(180),

  category: z.enum([
    "contract",
    "communication",
    "identification",
    "ruling",
    "pleading",
    "evidence",
    "other",
  ]),

  description: z.string().trim().max(2000),

  document_date: z.iso.date().nullable(),

  version: z.number().int().positive(),
});

type MutationResult =
  | { success: true }
  | { success: false; error: string };

type FileAccessResult =
  | {
      success: true;
      url: string;
      expiresAt: number;
    }
  | {
      success: false;
      error: string;
    };

// Comprueba que el documento pertenece al despacho y ya está almacenado antes de firmar un enlace
// temporal.
export async function getDocumentFileUrl(
  id: string,
  download = false
): Promise<FileAccessResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (
    !z.string().uuid().safeParse(id).success ||
    typeof download !== "boolean"
  ) {
    return {
      success: false,
      error: "Solicitud no válida.",
    };
  }

  const { data: document, error } = await supabase
    .from("documents")
    .select(`
      id,
      display_name,
      storage_key,
      storage_status,
      mime_type
    `)
    .eq("org_id", workspace.orgId)
    .eq("id", id)
    .eq("storage_status", "stored")
    .maybeSingle();

  if (error || !document) {
    return {
      success: false,
      error: "El documento no está disponible.",
    };
  }

  const filename = getDocumentFilename(
    document.display_name,
    document.mime_type
  );

  // La URL privada dura cinco minutos. Para una descarga se indica además el nombre del archivo.
  const expiresIn = 300;

  const { data, error: signedError } =
    await supabase.storage
      .from(BUCKET)
      .createSignedUrl(
        document.storage_key,
        expiresIn,
        download
          ? { download: filename }
          : undefined
      );

  if (signedError || !data?.signedUrl) {
    return {
      success: false,
      error: "No se pudo acceder al archivo.",
    };
  }

  return {
    success: true,
    url: data.signedUrl,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

// Actualiza la ficha solo si el documento sigue disponible y conserva la versión que recibió el
// formulario.
export async function updateDocumentMetadata(
  id: string,
  input: unknown
): Promise<MutationResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  const parsed = metadataSchema.safeParse(input);

  if (
    !z.string().uuid().safeParse(id).success ||
    !parsed.success
  ) {
    return {
      success: false,
      error: "Revisa los datos introducidos.",
    };
  }

  // La versión sirve como condición de la actualización. Los campos editados son los metadatos de la
  // ficha.
  const { version, ...metadata } = parsed.data;

  const { data, error } = await supabase
    .from("documents")
    .update({
      display_name: metadata.display_name,
      category: metadata.category,
      description: metadata.description || null,
      document_date: metadata.document_date,
    })
    .eq("id", id)
    .eq("org_id", workspace.orgId)
    .eq("version", version)
    .eq("storage_status", "stored")
    .is("archived_at", null)
    .select("id, client_id, case_id")
    .maybeSingle();

  if (error || !data) {
    return {
      success: false,
      error:
        "No se pudo actualizar el documento. Puede haber sido modificado o archivado por otro usuario. Recarga la página.",
    };
  }

  revalidatePath("/documentos");
  revalidatePath(`/documentos/${id}`);
  revalidatePath(`/clientes/${data.client_id}`);

  if (data.case_id) {
    revalidatePath(`/expedientes/${data.case_id}`);
  }

  return { success: true };
}

// Aplica el archivo o la restauración a la versión esperada y actualiza las pantallas donde se lista el
// documento.
export async function setDocumentArchived(
  id: string,
  archive: boolean,
  version: number
): Promise<MutationResult> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (
    !z.string().uuid().safeParse(id).success ||
    typeof archive !== "boolean" ||
    !z.number().int().positive().safeParse(version).success
  ) {
    return {
      success: false,
      error: "Solicitud no válida.",
    };
  }

  let query = supabase
    .from("documents")
    .update({
      archived_at: archive
        ? new Date().toISOString()
        : null,
    })
    .eq("id", id)
    .eq("org_id", workspace.orgId)
    .eq("version", version)
    .eq("storage_status", "stored");

  query = archive
    ? query.is("archived_at", null)
    : query.not("archived_at", "is", null);

  const { data, error } = await query
    .select("id, client_id, case_id")
    .maybeSingle();

  if (error || !data) {
    return {
      success: false,
      error:
        "No se pudo cambiar el estado del documento. Recarga la página e inténtalo de nuevo.",
    };
  }

  revalidatePath("/");
  revalidatePath("/documentos");
  revalidatePath(`/documentos/${id}`);
  revalidatePath(`/clientes/${data.client_id}`);

  if (data.case_id) {
    revalidatePath(`/expedientes/${data.case_id}`);
  }

  return { success: true };
}
