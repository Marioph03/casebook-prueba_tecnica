"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import {
  Archive,
  ArchiveRestore,
  LoaderCircle,
  AlertTriangle,
} from "lucide-react";

import { setDocumentArchived } from "../actions";

import {
  primaryClass,
  secondaryClass,
} from "@/components/workspace/ui";

interface Props {
  id: string;
  archived: boolean;
  version: number;
}

export function DocumentArchiveAction({
  id,
  archived,
  version,
}: Props) {
  const router = useRouter();

  const [confirming, setConfirming] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  async function execute() {
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const result = await setDocumentArchived(
        id,
        !archived,
        version
      );

      if (!result.success) {
        setError(result.error);
        return;
      }

      setConfirming(false);

      router.refresh();
    } catch {
      setError("No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className={secondaryClass}
      >
        {archived ? (
          <ArchiveRestore size={17} />
        ) : (
          <Archive size={17} />
        )}

        {archived ? "Restaurar" : "Archivar"}
      </button>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-document-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 grid size-12 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle size={25} />
            </div>

            <h2
              id="archive-document-title"
              className="text-xl font-semibold"
            >
              {archived
                ? "Restaurar documento"
                : "Archivar documento"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#63756b]">
              {archived
                ? "El documento volverá a aparecer en el listado principal."
                : "El documento dejará de aparecer en el listado principal. Su archivo y su historial se conservarán y podrás restaurarlo posteriormente."}
            </p>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className={secondaryClass}
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={execute}
                className={primaryClass}
              >
                {busy && (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                )}

                {archived ? "Restaurar" : "Archivar"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}