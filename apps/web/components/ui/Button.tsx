"use client";

import { type ButtonHTMLAttributes, forwardRef } from "react";
import Link, { type LinkProps } from "next/link";
import clsx from "clsx";
import { WheelSpinner } from "./WheelSpinner";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/**
 * Classes por variante seguem design/cycle-club-frontend/dist/styles.css
 * (.primary/.secondary/.danger/.quiet): o botao de perigo nao e um
 * vermelho solido, e uma superficie escura com texto e borda em tom de
 * vermelho de apoio — assim o estado de perigo nunca depende so da cor.
 */
/**
 * REDESIGN-2.md, auditoria item 7: "botão desabilitado com baixo contraste"
 * — opacidade sobre fundo escuro deixava o primário quase ilegível. Em vez
 * de só abaixar a opacidade (mancha escura sobre escuro), o estado
 * desabilitado vira uma superfície sólida e neutra (igual nas 4 variantes),
 * sempre com texto legível — assim "desabilitado" fica óbvio por cor E
 * continua lendo o texto do botão.
 */
// REDESIGN-4.md item 1: cores fixas viravam uma caixa escura solta no meio
// de botões claros no modo Dia — `borda`/`texto-suave`/`perigo` já resolvem
// certo nos dois modos.
const DISABLED = "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-borda disabled:text-texto-suave disabled:hover:translate-y-0 disabled:hover:brightness-100";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: clsx("bg-destaque text-[#140007] hover:brightness-110", DISABLED),
  secondary: clsx("bg-transparent text-texto border border-borda hover:border-destaque", DISABLED),
  danger: clsx("bg-perigo/15 text-perigo border border-perigo/40 hover:brightness-110", DISABLED),
  ghost: clsx("bg-raised text-texto-suave hover:text-texto", DISABLED),
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "min-h-touch px-3 py-1.5 text-xs",
  md: "min-h-control px-5 py-3 text-sm",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return clsx(
    // REDESIGN.md: "leve brilho/elevação no hover (desktop) e afundar no
    // toque (celular)" — só transform (translate/scale), sem mexer em
    // layout (nada de width/height), 150ms. `relative overflow-hidden`:
    // ancora o brilho (shimmer) do CTA primário, ver `ShimmerSweep` abaixo.
    "relative isolate inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-control font-bold transition duration-150 ease-out motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.97]",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

/**
 * REDESIGN-2.md, pedido extra C.9: "botão principal com um brilho que
 * atravessa de tempos em tempos (shimmer)". Só no CTA primário — um
 * diagonal translúcido que varre a largura do botão em loop lento.
 */
function ShimmerSweep() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 motion-safe:animate-shimmer"
      style={{ background: "linear-gradient(100deg, transparent 40%, rgba(255,255,255,0.35) 50%, transparent 60%)" }}
    />
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, disabled, className, children, ...props },
  ref,
) {
  return (
    <button ref={ref} disabled={disabled || loading} className={buttonClasses(variant, size, className)} {...props}>
      {variant === "primary" && !disabled && !loading && <ShimmerSweep />}
      {loading && <WheelSpinner className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
});

/** Link estilizado como botao — para CTAs e acoes de card que navegam em vez de disparar uma acao. */
export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: LinkProps & { variant?: Variant; size?: Size; className?: string; children: React.ReactNode }) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {variant === "primary" && <ShimmerSweep />}
      {children}
    </Link>
  );
}
