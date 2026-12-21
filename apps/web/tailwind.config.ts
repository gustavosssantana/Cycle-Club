import type { Config } from "tailwindcss";

/**
 * Tokens da identidade visual da Cycle Club. REDESIGN-4.md item 1: cores
 * oficiais da marca (ver `marca.pdf`) + modo Dia/Noite. Cada token agora
 * aponta pra uma variável CSS (`rgb(var(--color-x) / <alpha-value>)`) em vez
 * de um hex fixo, pra poder trocar de valor em runtime via
 * `[data-theme="dia"]` (ver `app/globals.css`) sem precisar recarregar nada
 * — e o `<alpha-value>` mantém funcionando o uso extenso de opacidade do
 * Tailwind pelo projeto (`bg-destaque/15`, `border-aviso/70` etc.).
 *
 * `aviso` continua um amarelo sempre vivo (fundo de pill/destaque, nos dois
 * modos — nunca usado como cor de TEXTO, porque amarelo em texto não tem
 * contraste nem no fundo escuro nem no claro). `realce` é o token NOVO,
 * tambem baseado no amarelo da marca, mas pensado pra texto: fica amarelo
 * vivo no Noite e um amarelo-escuro (ocre) legível no Dia — ver
 * PROGRESS-REDESIGN-4.md pela lista de onde cada um é usado.
 */
const corVar = (nome: string) => `rgb(var(--color-${nome}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        base: corVar("base"),
        "base-elevated": corVar("base-elevated"),
        raised: corVar("raised"),
        destaque: corVar("destaque"),
        roxo: corVar("roxo"),
        texto: corVar("texto"),
        "texto-suave": corVar("texto-suave"),
        borda: corVar("borda"),
        perigo: corVar("perigo"),
        sucesso: corVar("sucesso"),
        aviso: corVar("aviso"),
        realce: corVar("realce"),
        "destaque-texto": corVar("destaque-texto"),
      },
      fontFamily: {
        sans: ["var(--font-montserrat)", "Arial", "sans-serif"],
        display: ["var(--font-batsand)", "var(--font-montserrat)", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
        control: "12px",
      },
      spacing: {
        18: "4.5rem",
      },
      minHeight: {
        touch: "44px",
        control: "48px",
      },
      // REDESIGN.md: so transform/opacity (60fps no celular), 150-400ms.
      // `prefers-reduced-motion` ja desliga tudo isso globalmente (ver
      // app/globals.css, regra existente desde MELHORIAS.md Fase 3).
      keyframes: {
        "fade-up-in": { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        // "to" lê uma variável CSS (`--draw-x-to`, padrão 1 = largura cheia)
        // pra dar pra reaproveitar a mesma keyframe no sublinhado do título
        // (sempre 100%) e na barra de créditos (enche até X%, variável).
        "draw-x": { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(var(--draw-x-to, 1))" } },
        // Gráfico "Receita - últimos 7 dias" (gestão): o traço se desenha
        // da esquerda pra direita. Usa `pathLength="1"` no SVG (ver
        // `MiniAreaChart.tsx`) pra `strokeDashoffset` ser sempre 0-1,
        // independente do tamanho real do path.
        "draw-line": { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "0" } },
        // "faíscas piscam uma vez": entra apagada, pisca forte e FICA visível
        // (não some de novo — é decoração permanente do título, só a
        // entrada é animada).
        "spark-blink": {
          "0%": { opacity: "0", transform: "scale(0.6)" },
          "55%": { opacity: "1", transform: "scale(1.25)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "pop-select": {
          "0%": { transform: "scale(0.9)" },
          "55%": { transform: "scale(1.08)" },
          "100%": { transform: "scale(1)" },
        },
        "ring-expand": { from: { transform: "scale(0.6)", opacity: "0.9" }, to: { transform: "scale(1.9)", opacity: "0" } },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%": { transform: "translateX(-5px)" },
          "40%": { transform: "translateX(5px)" },
          "60%": { transform: "translateX(-4px)" },
          "80%": { transform: "translateX(4px)" },
        },
        "check-in": { from: { opacity: "0", transform: "scale(0.5)" }, to: { opacity: "1", transform: "scale(1)" } },
        "confetti-fall": {
          "0%": { transform: "translate(0, 0) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translate(var(--confetti-x, 0), 140px) rotate(var(--confetti-r, 180deg))", opacity: "0" },
        },
        "pulse-glow": { "0%, 100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
        "digit-in": { from: { opacity: "0", transform: "translateY(-10px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        // REDESIGN-2.md, pedido extra C: animações "vivas" (página parada já
        // tem vida), todas só transform/opacity, `motion-safe:` pra sumir
        // inteiras com "reduzir movimento" (não faz sentido deixar 1 frame
        // parado de uma pedalada/giro).
        "wheel-spin": { from: { transform: "rotate(0deg)" }, to: { transform: "rotate(360deg)" } },
        "pedal-spin": { from: { transform: "rotate(0deg)" }, to: { transform: "rotate(360deg)" } },
        "legs-pedal": {
          "0%, 100%": { transform: "rotate(0deg)" },
          "50%": { transform: "rotate(14deg)" },
        },
        "body-bob": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-2px)" },
        },
        "speed-scroll": { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        shimmer: { from: { transform: "translateX(-150%) skewX(-20deg)" }, to: { transform: "translateX(250%) skewX(-20deg)" } },
        sway: {
          "0%, 100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
        heartbeat: {
          "0%, 100%": { transform: "scale(1)" },
          "14%": { transform: "scale(1.22)" },
          "28%": { transform: "scale(0.96)" },
          "42%": { transform: "scale(1.14)" },
          "70%": { transform: "scale(1)" },
        },
        "kpi-bump": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.06)" },
        },
        "dot-pulse": {
          "0%, 100%": { transform: "scale(1)", opacity: "1" },
          "50%": { transform: "scale(1.8)", opacity: "0.35" },
        },
        "skeleton-sheen": { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(100%)" } },
        // Pedido extra C.10: "batimento cardíaco em linha neon" (avaliação
        // física) — um segmento de luz percorre o traço do ECG em loop.
        // `pathLength="1"` de novo: dasharray/offset ficam sempre 0-1.
        "ekg-sweep": { from: { strokeDashoffset: "0" }, to: { strokeDashoffset: "-2" } },
      },
      animation: {
        "fade-up-in": "fade-up-in 400ms cubic-bezier(0.16,1,0.3,1) both",
        "draw-x": "draw-x 400ms cubic-bezier(0.16,1,0.3,1) both",
        "draw-line": "draw-line 1100ms cubic-bezier(0.16,1,0.3,1) both",
        "spark-blink": "spark-blink 600ms ease-out both",
        "pop-select": "pop-select 350ms cubic-bezier(0.34,1.56,0.64,1) both",
        "ring-expand": "ring-expand 500ms ease-out both",
        shake: "shake 400ms ease-in-out both",
        "check-in": "check-in 250ms cubic-bezier(0.34,1.56,0.64,1) both",
        "confetti-fall": "confetti-fall 900ms ease-in both",
        "pulse-glow": "pulse-glow 3.5s ease-in-out infinite",
        "digit-in": "digit-in 220ms cubic-bezier(0.16,1,0.3,1) both",
        "wheel-spin": "wheel-spin 1.1s linear infinite",
        "pedal-spin": "pedal-spin 1.8s linear infinite",
        "legs-pedal": "legs-pedal 0.9s ease-in-out infinite",
        "body-bob": "body-bob 1.8s ease-in-out infinite",
        "speed-scroll": "speed-scroll 6s linear infinite",
        "speed-scroll-fast": "speed-scroll 3.5s linear infinite",
        shimmer: "shimmer 2.8s ease-in-out infinite",
        sway: "sway 2.6s ease-in-out infinite",
        heartbeat: "heartbeat 1.8s ease-in-out infinite",
        "kpi-bump": "kpi-bump 400ms cubic-bezier(0.34,1.56,0.64,1) both",
        "dot-pulse": "dot-pulse 1.8s ease-in-out infinite",
        "skeleton-sheen": "skeleton-sheen 1.6s ease-in-out infinite",
        "ekg-sweep": "ekg-sweep 2.4s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
