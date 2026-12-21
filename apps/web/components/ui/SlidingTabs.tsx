"use client";

/**
 * REDESIGN.md: "abas: indicador deslizante". Indicador 100%/N de largura,
 * posicionado por `translateX` (só transform) — sem medir nada em JS,
 * então funciona igual não importa o texto de cada aba.
 */
export function SlidingTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ value: T; label: string }>;
  active: T;
  onChange: (value: T) => void;
}) {
  const index = Math.max(0, tabs.findIndex((t) => t.value === active));
  return (
    <div className="relative flex rounded-control border border-borda bg-base-elevated p-1" role="tablist">
      <span
        aria-hidden
        className="absolute inset-y-1 rounded-[9px] bg-destaque transition-transform duration-300 ease-out"
        style={{ width: `calc(${100 / tabs.length}% - 4px)`, transform: `translateX(calc(${index * 100}% + ${index * 4}px))` }}
      />
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === active}
          onClick={() => onChange(tab.value)}
          className="relative z-10 min-h-touch flex-1 rounded-[9px] text-sm font-bold text-texto-suave transition-colors aria-selected:text-[#140007]"
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
