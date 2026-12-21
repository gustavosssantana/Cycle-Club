import cron from "node-cron";
import { jobLembreteAula } from "./lembrete-aula.job.js";
import { jobListaEsperaExpiracao } from "./lista-espera-expiracao.job.js";
import { jobCarrinhoAbandonado } from "./carrinho-abandonado.job.js";
import { jobCreditosVencendo } from "./creditos-vencendo.job.js";
import { jobReativacaoSumidos } from "./reativacao-sumidos.job.js";
import { jobSequenciaPosExperimental } from "./sequencia-pos-experimental.job.js";
import { jobAniversario } from "./aniversario.job.js";
import { jobRelatorioMensal } from "./relatorio-mensal.job.js";
import { jobSincronizacao } from "./sincronizacao.job.js";
import { jobConfirmacaoPagamentos } from "./confirmacao-pagamentos.job.js";
import { jobSincronizacaoFinanceiro } from "./sincronizacao-financeiro.job.js";
import { jobRenovacaoCreditosMensal } from "./renovacao-creditos-mensal.job.js";

/**
 * Agenda todas as automacoes da secao 6.4 do CLAUDE.md. So e chamado pelo
 * `server.ts` (nunca em teste, que usa `buildApp()` sem scheduler — os
 * jobs sao testados chamando a funcao diretamente).
 */
export function startScheduler(): void {
  cron.schedule("*/15 * * * *", () => void jobLembreteAula());
  cron.schedule("*/5 * * * *", () => void jobListaEsperaExpiracao());
  cron.schedule("0 * * * *", () => void jobCarrinhoAbandonado());
  cron.schedule("0 9 * * *", () => void jobCreditosVencendo());
  cron.schedule("0 9 * * *", () => void jobReativacaoSumidos());
  cron.schedule("0 10 * * *", () => void jobSequenciaPosExperimental());
  cron.schedule("0 8 * * *", () => void jobAniversario());
  cron.schedule("0 8 1 * *", () => void jobRelatorioMensal());
  // OPCAO-B.md item 3: 1x por dia, de madrugada (chamada mais barata no plano PRO).
  cron.schedule("0 4 * * *", () => void jobSincronizacao());
  // OPCAO-B.md item 5: confirmação de Pix por intervalo crescente (1 min no mínimo).
  cron.schedule("* * * * *", () => void jobConfirmacaoPagamentos());
  // OPCAO-B.md "Financeiro completo": vendas de balcão, 1x por dia de madrugada.
  cron.schedule("0 5 * * *", () => void jobSincronizacaoFinanceiro());
  // PLANOS.md item 2: renovação mensal sem acúmulo (CC ADDON/COMBO 4 e 8).
  cron.schedule("0 7 * * *", () => void jobRenovacaoCreditosMensal());
}
