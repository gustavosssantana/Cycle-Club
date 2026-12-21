/**
 * Cache em memoria com expiracao, usado SO pelo `HttpEvoClient`. A API do
 * EVO pode ser cobrada por uso, entao evitamos consultar agenda/dados do
 * aluno a cada clique — como pedido na secao 5 do CLAUDE.md.
 *
 * E em memoria (nao no banco) de proposito: e um cache de curtissimo prazo
 * (segundos a poucos minutos) e a API roda como um unico processo — nao
 * precisa sobreviver a um restart nem ser compartilhado entre instancias.
 * Se um dia a API rodar com varias instancias, troque por Redis aqui sem
 * mudar nenhum chamador.
 */
export class TtlCache {
  private store = new Map<string, { value: unknown; expiresAt: number }>();

  async wrap<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const hit = this.store.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.value as T;
    }
    const value = await fn();
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }

  invalidate(keyPrefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(keyPrefix)) this.store.delete(key);
    }
  }

  clear(): void {
    this.store.clear();
  }
}

/**
 * Cadencia pedida no EVO.md: agenda/mapa da sala a cada 15 min (nao a cada
 * clique), contratos e professores 1x por dia (mudam raramente). Dados de
 * aluno individual (perfil, treino, avaliacao fisica) ficam no meio do
 * caminho — nao tem cadencia definida no EVO.md, mas tambem nao devem bater
 * no EVO a cada clique, entao usam o mesmo TTL da agenda.
 */
export const TTL = {
  SCHEDULE_MS: 15 * 60_000,
  MEMBER_MS: 15 * 60_000,
  CATALOG_MS: 24 * 60 * 60_000,
};
