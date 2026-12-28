// Comprueba que el contenido binario corresponde al tipo y tamaño declarados y calcula su huella. La
// carga y la lectura comparten esta validación.

import "server-only";

import { createHash } from "node:crypto";

import { MAX_DOCUMENT_SIZE } from "./model";

export type DocumentMimeType =
  | "application/pdf"
  | "text/plain";

type ValidationResult =
  | {
      valid: true;
      sha256: string;
    }
  | {
      valid: false;
      error: string;
    };

// Comprueba el tamaño real y revisa el contenido según el formato. Solo calcula la huella si el archivo
// pasa esas comprobaciones.
export function validateDocumentBytes(
  bytes: Uint8Array,
  mimeType: DocumentMimeType,
  expectedSize: number
): ValidationResult {
  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > MAX_DOCUMENT_SIZE
  ) {
    return {
      valid: false,
      error: "El tamaño del archivo no está permitido.",
    };
  }

  if (bytes.byteLength !== expectedSize) {
    return {
      valid: false,
      error: "El tamaño no coincide con el archivo reservado.",
    };
  }

  if (mimeType === "application/pdf") {
    const header = Buffer.from(
      bytes.subarray(0, 5)
    ).toString("ascii");

    if (header !== "%PDF-") {
      return {
        valid: false,
        error: "El archivo no contiene una cabecera PDF válida.",
      };
    }

    const tail = Buffer.from(
      bytes.subarray(Math.max(0, bytes.length - 1024))
    ).toString("latin1");

    if (!tail.includes("%%EOF")) {
      return {
        valid: false,
        error: "El archivo PDF parece estar incompleto.",
      };
    }
  } else if (mimeType === "text/plain") {
    try {
      const text = new TextDecoder("utf-8", {
        fatal: true,
      }).decode(bytes);

      if (text.includes("\0")) {
        return {
          valid: false,
          error: "El archivo contiene datos binarios.",
        };
      }
    } catch {
      return {
        valid: false,
        error: "El archivo TXT debe utilizar codificación UTF-8.",
      };
    }
  } else {
    return {
      valid: false,
      error: "Formato de archivo no permitido.",
    };
  }

  const sha256 = createHash("sha256")
    .update(bytes)
    .digest("hex");

  return {
    valid: true,
    sha256,
  };
}