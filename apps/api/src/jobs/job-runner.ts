import type { JobName } from "@cycle-club/shared";
import { prisma } from "../lib/prisma.js";

/**
 * Automacoes que nunca podem ser desligadas pela gestao: são parte do
 * fluxo de negócio, não e-mails de marketing concorrendo com o CRM do EVO.
 * - `LISTA_ESPERA_EXPIRACAO` (EVO-CLIENTE.md item 7): se desligável, a
 *   fila de espera travaria pra sempre no primeiro convocado que não
 *   confirmar.
 * - `CONFIRMACAO_PAGAMENTOS` (OPCAO-B.md item 5): se desligável, um Pix
 *   pago ficaria para sempre sem creditar o pacote/crédito do aluno.
 * - `RENOVACAO_CREDITOS_MENSAL` (PLANOS.md item 2): se desligável, os
 *   planos 4/8 aulas por mês parariam de renovar e o aluno ficaria sem
 *   crédito nenhum pro resto do contrato anual.
 */
const SEMPRE_LIGADA: JobName[] = ["LISTA_ESPERA_EXPIRACAO", "CONFIRMACAO_PAGAMENTOS", "RENOVACAO_CREDITOS_MENSAL"];

// MELHORIAS.md Fase 1: trava contra duas execuções da MESMA automação ao
// mesmo tempo — sem isso, uma automação lenta (ex.: confirmação de
// pagamento, a cada 1 min) que ainda não terminou podia ser disparada de
// novo pelo próximo tick do cron, rodando duas vezes em paralelo (ex.:
// duas promoções da mesma vaga da lista de espera). Um `Job` "EXECUTANDO"
// mais velho que isso é tratado como travado (processo morreu no meio) e
// ignorado, pra nunca bloquear a automação pra sempre.
const EXECUCAO_TRAVADA_DEPOIS_DE_MS = 10 * 60_000;

/**
 * Roda uma automacao registrando inicio/fim/erro na tabela `Job` (secao
 * 6.4 do CLAUDE.md: "cada execucao fica registrada"). Pula a execucao se
 * a automacao estiver desligada em `Settings.automationsEnabled` — exceto
 * as de `SEMPRE_LIGADA`, que ignoram esse desligamento — ou se já existir
 * uma execução da mesma automação em andamento.
 */
export async function runJob(name: JobName, fn: () => Promise<string | void>): Promise<void> {
  const habilitada = SEMPRE_LIGADA.includes(name) || (await isJobEnabled(name));
  if (!habilitada) return;

  const emExecucao = await prisma.job.findFirst({
    where: { name, status: "EXECUTANDO", startedAt: { gt: new Date(Date.now() - EXECUCAO_TRAVADA_DEPOIS_DE_MS) } },
  });
  if (emExecucao) {
    console.warn(`[jobs] ${name} já está em execução (desde ${emExecucao.startedAt.toISOString()}) — pulando esta chamada.`);
    return;
  }

  const job = await prisma.job.create({ data: { name, status: "EXECUTANDO" } });
  try {
    const resumo = await fn();
    await prisma.job.update({
      where: { id: job.id },
      data: { status: "SUCESSO", finishedAt: new Date(), summary: resumo ?? undefined },
    });
  } catch (err) {
    await prisma.job.update({
      where: { id: job.id },
      data: { status: "ERRO", finishedAt: new Date(), error: err instanceof Error ? err.message : String(err) },
    });
  }
}

async function isJobEnabled(name: JobName): Promise<boolean> {
  const settings = await prisma.settings.findFirst();
  if (!settings) return true;
  try {
    const config = JSON.parse(settings.automationsEnabled || "{}") as Record<string, boolean>;
    return config[name] !== false;
  } catch {
    return true;
  }
}

/** Evita reenviar o mesmo e-mail pro mesmo destinatario mais de uma vez dentro de `dias`. */
export async function jaEnviadoRecentemente(toEmail: string, template: string, dias: number): Promise<boolean> {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60_000);
  const existente = await prisma.emailMessage.findFirst({ where: { toEmail, template, sentAt: { gte: desde } } });
  return Boolean(existente);
}
