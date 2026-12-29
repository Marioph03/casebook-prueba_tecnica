import Image from "next/image";
import { PRODUCT_NAME } from "@/lib/brand";

type BrandMarkProps = {
  surface?: "dark" | "theme";
  compactOnMobile?: boolean;
};

// El acceso adapta la firma al tema. La barra lateral mantiene su fondo verde en ambos temas.
export function BrandMark({ surface = "dark", compactOnMobile = false }: BrandMarkProps) {
  return (
    <span className="inline-flex shrink-0 items-center">
      <span className="sr-only">{PRODUCT_NAME}</span>
      {compactOnMobile && (
        <Image src="/brand/casebook-icon.svg" alt="" width={36} height={36} unoptimized className="min-[400px]:hidden" />
      )}
      <span className={compactOnMobile ? "hidden min-[400px]:block" : undefined}>
        {surface === "theme" && (
          <Image src="/brand/casebook-light.svg" alt="" width={160} height={36} unoptimized className="dark:hidden" />
        )}
        <Image
          src="/brand/casebook-horizontal.svg"
          alt=""
          width={160}
          height={36}
          unoptimized
          className={surface === "theme" ? "hidden dark:block" : undefined}
        />
      </span>
    </span>
  );
}
