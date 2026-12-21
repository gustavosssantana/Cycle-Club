import { BrushTitle } from "./BrushTitle";

export function PageHeader({
  title,
  description,
  eyebrow,
  action,
  highlight,
  titleSize = "lg",
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: React.ReactNode;
  /** Trecho do título a destacar em magenta + sublinhado — padrão: a última palavra (BrushTitle). */
  highlight?: string;
  titleSize?: "lg" | "md" | "sm";
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.15em] text-destaque-texto">{eyebrow}</p>}
        <BrushTitle highlight={highlight} size={titleSize}>
          {title}
        </BrushTitle>
        {description && <p className="mt-1 text-sm text-texto-suave">{description}</p>}
      </div>
      {action}
    </div>
  );
}
