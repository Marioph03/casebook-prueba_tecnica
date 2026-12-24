"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  MAX_DOCUMENT_SIZE,
  ALLOWED_MIME_TYPES,
} from "@/lib/documents/model";

import {
  validateDocumentBytes,
  type DocumentMimeType,
} from "@/lib/documents/validation";

const BUCKET = "legal-documents";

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
    const { data: failed, error: markError } =
      await admin
        .from("documents")
        .update({
          storage_status: "error",
        })
        .eq("id", id)
        .eq("org_id", workspace.orgId)
        .eq("created_by", workspace.userId)
        .eq("storage_status", "pending")
        .select("id")
        .maybeSingle();

    if (!markError && failed) {
      await admin.storage
        .from(BUCKET)
        .remove([document.storage_key]);
    }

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
      .eq("storage_status", "pending")
      .select("id")
      .maybeSingle();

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
    .select("id, storage_key")
    .eq("id", id)
    .eq("org_id", workspace.orgId)
    .eq("created_by", workspace.userId)
    .eq("storage_status", "pending")
    .maybeSingle();

  if (!document) {
    return;
  }

  const admin = createAdminClient();

  const { data: failed, error } = await admin
    .from("documents")
    .update({
      storage_status: "error",
    })
    .eq("id", id)
    .eq("org_id", workspace.orgId)
    .eq("created_by", workspace.userId)
    .eq("storage_status", "pending")
    .select("id")
    .maybeSingle();

  if (!error && failed) {
    await admin.storage
      .from(BUCKET)
      .remove([document.storage_key]);
  }

  revalidatePath("/documentos");
}