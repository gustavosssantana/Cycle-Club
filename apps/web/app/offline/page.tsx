import { WifiOff } from "lucide-react";

// MELHORIAS.md Fase 6: página "sem conexão" do PWA — o service worker serve
// esta página (pré-cacheada na instalação) quando a navegação falha por
// falta de rede. Propositalmente simples e sem busca de dado nenhuma (teria
// que ser pré-cacheada também, e dado de reserva/crédito velho é pior que
// nada — por isso o service worker nunca cacheia resposta de API).
export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-base px-6 text-center text-texto">
      <WifiOff className="h-10 w-10 text-texto-suave" aria-hidden />
      <h1 className="text-xl font-bold">Você está sem conexão</h1>
      <p className="max-w-sm text-sm text-texto-suave">
        Não foi possível carregar esta página. Verifique sua internet e tente de novo.
      </p>
      {/* <a> de propósito, não <Link>: esta página pode ser a única coisa que carregou
          (vinda do cache do service worker, sem rede) — <Link> depende do roteador
          client-side já ter hidratado; um <a> normal sempre funciona, mesmo sem JS. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/"
        className="mt-2 inline-flex min-h-control items-center justify-center rounded-control bg-destaque px-5 text-sm font-bold text-[#140007]"
      >
        Tentar de novo
      </a>
    </div>
  );
}
