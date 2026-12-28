import { Scale } from "lucide-react";

// El sello y el nombre identifican LexDesk tanto en el acceso como en el espacio de trabajo.
export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-sm border border-brand-gold text-brand-gold">
        <Scale size={19} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span className="text-xl leading-none font-semibold tracking-[-0.035em]">LexDesk</span>
    </span>
  );
}
