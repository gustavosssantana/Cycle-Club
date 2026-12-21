// MELHORIAS.md Fase 6: service worker do PWA — SÓ arquivos estáticos (JS/CSS
// do _next/static, fontes, imagens, ícones). Nunca cacheia resposta da API
// nem de nenhuma página dinâmica: dado de reserva/crédito velho seria pior
// que não ter PWA nenhum. Sem Workbox nem nenhuma biblioteca — vanilla JS.

const CACHE_VERSION = "v1";
const CACHE_NAME = `cycle-club-estatico-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE = [OFFLINE_URL, "/logo.svg", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Só arquivo estático de verdade — nunca uma rota de página nem de API. */
function ehArquivoEstatico(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname === "/logo.svg" ||
    url.pathname === "/logo-color.svg" ||
    url.pathname === "/manifest.json"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // nunca intercepta a API (outra origem/porta)

  // Navegação (o usuário abrindo/trocando de página): tenta a rede primeiro
  // — sempre a versão mais nova da página — e só cai pro offline se a rede
  // falhar de verdade.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL)),
    );
    return;
  }

  if (!ehArquivoEstatico(url)) return; // qualquer outra coisa (API, RSC payload etc.) passa direto, sem cache

  event.respondWith(
    caches.match(request).then((cacheado) => {
      if (cacheado) return cacheado;
      return fetch(request).then((resposta) => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copia));
        }
        return resposta;
      });
    }),
  );
});
