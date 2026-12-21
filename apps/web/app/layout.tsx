import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import clsx from "clsx";
import "./globals.css";
import { SessionProvider } from "../lib/session-context";
import { ThemeProvider } from "../lib/theme-context";
import { ToastProvider } from "../components/ui/Toast";
import { PwaRegister } from "../components/PwaRegister";
import { montserrat, batsand } from "../lib/fonts";

/**
 * REDESIGN-4.md item 2: evita o "flash" do tema errado. `app/layout.tsx` é
 * Server Component — lemos o cookie (escrito por `lib/theme-context.tsx` a
 * cada troca, igual ao `localStorage`) e já nascemos com o `data-theme`
 * certo no HTML do servidor, então cliente e servidor concordam desde o
 * início (sem warning de hidratação, sem 1 frame de flash). O script inline
 * é só um fallback pro 1º toggle de quem já tinha o `localStorage` salvo de
 * antes deste cookie existir — depois dessa primeira troca o cookie passa a
 * existir e cobre todas as próximas visitas.
 */
const SCRIPT_TEMA_INICIAL = `
try {
  if (!document.cookie.includes("cycle-tema=") && window.localStorage.getItem("cycle-tema") === "dia") {
    document.documentElement.setAttribute("data-theme", "dia");
  }
} catch (e) {}
`;

// MELHORIAS.md Fase 6: PWA leve — manifest com nome/cores/ícones da marca,
// instalável no celular/tablet. `themeColor` fica em `viewport` (não em
// `metadata`) desde o Next.js 14, senão o build avisa que está no lugar
// errado.
export const metadata: Metadata = {
  title: "Cycle Club Overall",
  description: "Plataforma Cycle Club — agende suas aulas de Bike indoor, HIIT, Bootcamp e Gym.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cycle Club",
  },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#161420",
};

/** SEGURANCA.md seção C: faixa discreta no modo demonstração, pra não confundir com o sistema real. */
function DemoModeBanner() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") return null;
  return (
    <div className="bg-destaque px-3 py-1 text-center text-xs font-bold text-[#140007]">
      Modo demonstração — dados de exemplo, não é o sistema real
    </div>
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tema = (await cookies()).get("cycle-tema")?.value;
  return (
    <html
      lang="pt-BR"
      className={clsx(montserrat.variable, batsand.variable)}
      data-theme={tema === "dia" ? "dia" : undefined}
      suppressHydrationWarning
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts -- precisa rodar antes da 1a pintura, ver comentario acima */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
      </head>
      <body className="min-h-screen bg-base font-sans text-texto antialiased">
        <DemoModeBanner />
        <PwaRegister />
        <ToastProvider>
          <SessionProvider>
            <ThemeProvider>{children}</ThemeProvider>
          </SessionProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
