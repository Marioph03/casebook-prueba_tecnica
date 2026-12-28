// Lee un documento privado y prepara los fragmentos que podrá encontrar el asistente. Comprueba la
// integridad del archivo antes de pasar su contenido al lector.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/workspace";

import { createAdminClient } from "@/lib/supabase/admin";

import { extractDocumentText } from "@/lib/ai/extract-text";

import { buildDocumentIndex } from "@/lib/ai/chunk-text";

import {
  validateDocumentBytes,
  type DocumentMimeType,
} from "@/lib/documents/validation";

import {
  type IndexingStatus,
} from "@/lib/ai/indexing-model";

type Result =
  | {
      success: true;
      status: IndexingStatus;
      chunks: number;
      pagesProcessed: number;
    }
  | {
      success: false;
      error: string;
    };

export async function indexDocument(
  documentId: string
): Promise<Result> {
  const { supabase, workspace } =
    await requireWorkspace();

  if (
    !z.string().uuid()
      .safeParse(documentId).success
  ) {
    return {
      success: false,
      error: "Documento no válido.",
    };
  }

  const { data: document, error } =
    await supabase
      .from("documents")
      .select(`
        id,
        org_id,
        client_id,
        case_id,
        storage_key,
        storage_status,
        reading_status,
        mime_type,
        size_bytes,
        sha256,
        archived_at,
        version
      `)
      .eq("org_id", workspace.orgId)
      .eq("id", documentId)
      .maybeSingle();

  if (
    error ||
    !document ||
    document.storage_status !== "stored" ||
    document.archived_at
  ) {
    return {
      success: false,
      error:
        "El documento no está disponible para su análisis.",
    };
  }

  try {
    // Se descarga con la sesión del usuario para aplicar los permisos del archivo privado.

    const { data: file, error: downloadError } =
      await supabase.storage
        .from("legal-documents")
        .download(document.storage_key);

    if (downloadError || !file) {
      throw new Error("DOWNLOAD_FAILED");
    }

    const bytes = new Uint8Array(
      await file.arrayBuffer()
    );

    // La huella debe coincidir con la registrada al subir el documento para analizar exactamente ese
    // binario.
    const validation = validateDocumentBytes(
      bytes,
      document.mime_type as DocumentMimeType,
      document.size_bytes
    );

    if (
      !validation.valid ||
      validation.sha256 !== document.sha256
    ) {
      throw new Error("INTEGRITY_CHECK_FAILED");
    }

    const extraction =
      await extractDocumentText(
        bytes,
        document.mime_type
      );

    // La extracción produce páginas. El índice las convierte en fragmentos y calcula el estado de
    // lectura.
    const index =
      buildDocumentIndex(extraction);

    // Solo el cliente de servidor tiene permiso para reemplazar el índice en Supabase.

    const admin = createAdminClient();

    // El procedimiento de Supabase sustituye los fragmentos y el estado en la misma operación.
    const { error: indexError } =
      await admin.rpc(
        "replace_document_index",
        {
          p_org_id: workspace.orgId,

          p_document_id: document.id,

          p_actor_id: workspace.userId,

          p_expected_version: document.version,

          p_chunks: index.chunks,

          p_pages_processed:
            index.pagesProcessed,

          p_pages_total:
            index.pagesTotal,

          p_reading_status:
            index.status,
        }
      );

    if (indexError) {
      throw new Error("INDEX_SAVE_FAILED");
    }

    revalidatePath("/");
    revalidatePath("/documentos");
    revalidatePath(`/documentos/${document.id}`);

    revalidatePath(
      `/clientes/${document.client_id}`
    );

    if (document.case_id) {
      revalidatePath(
        `/expedientes/${document.case_id}`
      );
    }

    return {
      success: true,

      status: index.status,

      chunks: index.chunks.length,

      pagesProcessed:
        index.pagesProcessed,
    };
  } catch {
    return {
      success: false,

      error:
        "No se pudo analizar el documento. Comprueba que sea un archivo válido y que no esté protegido por contraseña.",
    };
  }
}
