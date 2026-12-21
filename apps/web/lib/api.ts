"use client";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return undefined as T;

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await response.json().catch(() => null) : await response.text();

  if (!response.ok) {
    if (isJson && body?.error) {
      throw new ApiError(body.error.code, body.error.message, response.status, body.error.details);
    }
    throw new ApiError("ERRO_INTERNO", "Algo deu errado. Tente novamente.", response.status);
  }

  return body as T;
}

// MELHORIAS.md Fase 2: cache leve em memória (sem biblioteca nenhuma) só pra
// evitar pedido repetido pro MESMO caminho numa janela curta — duplo fetch
// (ex.: Strict Mode), vários componentes pedindo o mesmo dado, ida-e-volta
// rápida entre telas. Qualquer POST/PUT/DELETE que der certo limpa o cache
// inteiro: mais simples e mais seguro do que tentar adivinhar o que cada
// mutação afeta — nenhuma tela mostra dado velho depois de uma ação (reserva,
// cancelamento, compra, login/logout etc., que são todos POST).
const GET_CACHE_TTL_MS = 10_000;
const getCache = new Map<string, { promise: Promise<unknown>; expiresAt: number }>();

function cachedGet<T>(path: string): Promise<T> {
  const cached = getCache.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.promise as Promise<T>;

  const promise = request<T>(path, { method: "GET" }).catch((err) => {
    getCache.delete(path);
    throw err;
  });
  getCache.set(path, { promise, expiresAt: Date.now() + GET_CACHE_TTL_MS });
  return promise;
}

function mutate<T>(path: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<T> {
  return request<T>(path, { method, body: body ? JSON.stringify(body) : undefined }).then((result) => {
    getCache.clear();
    return result;
  });
}

export const api = {
  get: <T>(path: string) => cachedGet<T>(path),
  post: <T>(path: string, body?: unknown) => mutate<T>(path, "POST", body),
  put: <T>(path: string, body?: unknown) => mutate<T>(path, "PUT", body),
  delete: <T>(path: string) => mutate<T>(path, "DELETE"),
  /** Para downloads (.xlsx, .ics): devolve o Blob em vez de tentar parsear JSON. */
  async download(path: string): Promise<Blob> {
    const response = await fetch(`${API_BASE_URL}${path}`, { credentials: "include" });
    if (!response.ok) throw new ApiError("ERRO_INTERNO", "Não foi possível baixar o arquivo.", response.status);
    return response.blob();
  },
  /** Upload de arquivo (multipart) — PLANOS.md item 3 (fotos do projeto). Sem Content-Type manual: o navegador monta o boundary sozinho. */
  async upload<T>(path: string, formData: FormData): Promise<T> {
    const result = await request<T>(path, { method: "POST", body: formData });
    getCache.clear();
    return result;
  },
};

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
