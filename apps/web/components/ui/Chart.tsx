"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/**
 * O recharts anima a entrada por padrão (barras crescem, a linha/área se
 * desenha — REDESIGN.md: "barras de ocupação crescem", "o gráfico de
 * receita desenha a linha e depois a área"), mas não olha sozinho pra
 * `prefers-reduced-motion` (a regra global em app/globals.css só reduz
 * `animation`/`transition` do CSS, não as animações internas do SVG do
 * recharts). Checa na mão aqui.
 */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mql.matches);
    const listener = (e: MediaQueryListEvent) => setReduced(e.matches);
    mql.addEventListener("change", listener);
    return () => mql.removeEventListener("change", listener);
  }, []);
  return reduced;
}

export interface ChartPoint {
  label: string;
  value: number;
}

/**
 * Grafico de barras ou linha/area, no estilo do protocolo visual
 * (design/cycle-club-frontend/dist/styles.css: barra rosa na ultima
 * coluna, linha/area em degrade rosa). `aria-label` descreve os valores
 * por extenso para quem usa leitor de tela, ja que o SVG do recharts nao
 * expoe os dados em texto.
 */
export function Chart({
  data,
  type = "bar",
  valueFormatter,
}: {
  data: ChartPoint[];
  type?: "bar" | "line";
  valueFormatter?: (value: number) => string;
}) {
  const describe = data.map((d) => `${d.label}: ${valueFormatter ? valueFormatter(d.value) : d.value}`).join(", ");
  const reducedMotion = usePrefersReducedMotion();
  const tooltipStyle = {
    background: "#1c1529",
    border: "1px solid #30243e",
    borderRadius: 10,
    color: "#faf8ff",
    fontSize: 13,
  };

  return (
    <div className="h-60 w-full" role="img" aria-label={describe}>
      <ResponsiveContainer width="100%" height="100%">
        {type === "bar" ? (
          <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid stroke="#30243e" vertical={false} />
            <XAxis dataKey="label" stroke="#ada4bc" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: "#ffffff0a" }}
              formatter={(value: number) => (valueFormatter ? valueFormatter(value) : value)}
              contentStyle={tooltipStyle}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={!reducedMotion}>
              {data.map((_, index) => (
                <Cell key={index} fill={index === data.length - 1 ? "#EC0A67" : "#69234f"} />
              ))}
            </Bar>
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="chartArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EC0A67" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#EC0A67" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#30243e" vertical={false} />
            <XAxis dataKey="label" stroke="#ada4bc" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip formatter={(value: number) => (valueFormatter ? valueFormatter(value) : value)} contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#EC0A67"
              strokeWidth={3}
              fill="url(#chartArea)"
              dot={{ fill: "#EC0A67", r: 4, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              isAnimationActive={!reducedMotion}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
