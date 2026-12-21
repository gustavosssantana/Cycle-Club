import { runJob } from "./job-runner.js";
import { sincronizarFinanceiroBalcao } from "../modules/management/financeiro-sync.service.js";

/**
 * OPCAO-B.md, "Financeiro completo no nosso sistema" — traz vendas feitas
 * no balcão (direto no EVO, fora do site) pro nosso banco, 1x por dia de
 * madrugada. Também disparável sob demanda ("Sincronizar financeiro
 * agora" na gestão).
 */
export async function jobSincronizacaoFinanceiro(): Promise<void> {
  await runJob("SINCRONIZACAO_FINANCEIRO", async () => {
    const { criadas, ignoradas } = await sincronizarFinanceiroBalcao();
    return `${criadas} venda(s) de balcão sincronizada(s), ${ignoradas} ignorada(s) (aluno sem conta local).`;
  });
}
