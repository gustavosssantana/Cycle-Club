import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";

/**
 * REDESIGN-4.md item 1: eram cores hex fixas — ficavam escuras mesmo no
 * modo Dia (campo escuro com texto escuro em cima, ilegível). `borda` e
 * `base-elevated` já são os tokens certos pra "contorno" e "superfície de
 * controle" nos dois modos.
 */
const FIELD_CLASSES =
  "w-full min-h-control rounded-[10px] border border-borda bg-base-elevated px-3.5 py-3 text-sm text-texto placeholder:text-texto-suave focus-visible:border-destaque disabled:opacity-50";

interface FieldWrapperProps {
  label?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  htmlFor?: string;
}

export function Field({ label, error, hint, children, htmlFor }: FieldWrapperProps) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5">
      {label && <span className="text-sm font-bold text-texto">{label}</span>}
      {children}
      {hint && !error && <span className="text-xs text-texto-suave">{hint}</span>}
      {error && (
        <span className="text-xs text-perigo" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={clsx(FIELD_CLASSES, className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={clsx(FIELD_CLASSES, "min-h-[120px] resize-y py-3", className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <span className="relative block">
      {/* REDESIGN-4.md item 1: a seta era uma imagem SVG embutida com cor
          fixa (`#ada4bc`, o texto-suave só do Noite) — não dava pra trocar
          de cor em runtime. Um ícone de verdade, posicionado por cima,
          acompanha o token `texto-suave` nos dois modos. */}
      <select ref={ref} className={clsx(FIELD_CLASSES, "appearance-none pr-9", className)} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-texto-suave"
      />
    </span>
  );
});
