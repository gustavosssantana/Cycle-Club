import createBundleAnalyzer from "@next/bundle-analyzer";

// MELHORIAS.md Fase 0: medir tamanho do JS por página. Só gera o relatório
// quando ANALYZE=true (nunca no build normal) — `pnpm analyze` no apps/web.
const withBundleAnalyzer = createBundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@cycle-club/shared"],
  // NEXT15.md: o Next.js 15 passou a mostrar, por padrão, um indicador de
  // dev tools flutuante no canto inferior esquerdo — exatamente onde fica
  // a primeira aba do menu inferior (celular), cobrindo o "Início". Como
  // `pnpm demo` roda em modo dev (é o que o Gustavo usa pra apresentar pro
  // cliente), isso apareceria na demonstração. Desligado pra manter o
  // visual idêntico ao de antes da migração.
  devIndicators: false,
  // MELHORIAS.md Fase 2: cabeçalho de cache correto pros arquivos estáticos
  // (logo, imagens) — o `_next/static/*` (JS/CSS/fontes do next/font) já
  // vem com cache forte automático do próprio Next.js; o que falta é só
  // pro conteúdo de `public/`, que um servidor self-hosted (não é Vercel)
  // não cacheia sozinho.
  async headers() {
    return [
      {
        source: "/:path(logo.svg|logo-color.svg|images/.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // PROGRESS-DEMO.md (demo-segunda): quando o site e a API moram em domínios
  // diferentes (Vercel + Render), o cookie de sessão (`sameSite: "lax"`,
  // proposital contra CSRF — SEGURANCA.md) não é enviado em chamadas
  // cross-site. Em vez de afrouxar o cookie, faz o navegador falar sempre
  // com o próprio domínio do site (`NEXT_PUBLIC_API_URL=/api-proxy`) e o
  // Next.js, no servidor, repassa pra API de verdade — sem mudar nada da
  // API nem do cookie. Só ativa com `API_PROXY_TARGET` definida (produção
  // "demo"); em dev local (API_BASE_URL = http://localhost:3333 direto),
  // isso fica vazio e não faz nada.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    if (!target) return [];
    return [{ source: "/api-proxy/:path*", destination: `${target}/:path*` }];
  },
};

export default withBundleAnalyzer(nextConfig);
