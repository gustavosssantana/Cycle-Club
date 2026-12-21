import clsx from "clsx";

/**
 * REDESIGN-2.md, pedido extra C.4: "carregamento com roda de bike girando
 * (no lugar do spinner genérico)". Usada no `Button` (loading) e no
 * `Spinner` de página cheia — espaço idêntico ao `Loader2` que substitui,
 * pra não quebrar nenhum layout existente.
 */
export function WheelSpinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={clsx("motion-safe:animate-wheel-spin", className)} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.3" />
      <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="6" x2="12" y2="18" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
      <line x1="6" y1="12" x2="18" y2="12" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
      <line x1="7.8" y1="7.8" x2="16.2" y2="16.2" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
      <line x1="16.2" y1="7.8" x2="7.8" y2="16.2" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
    </svg>
  );
}
