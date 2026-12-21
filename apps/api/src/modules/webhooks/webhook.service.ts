import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { confirmarVendaPaga } from "../checkout/sale-confirmation.service.js";

export type WebhookEventType = "RESERVA" | "VENDA" | "PRESENCA" | "CADASTRO";

/**
 * Processa um evento de webhook do EVO (secao 5 do CLAUDE.md — rota
 * `POST /webhooks/evo`) ou simulado pela gestao em dev. Como ainda nao
 * vimos o payload real do EVO, cada ramo so faz o que consegue inferir
 * com seguranca a partir dos campos esperados — o resto fica documentado
 * como TODO (ver DECISIONS.md, Fase 10).
 */
export async function processarWebhook(eventType: WebhookEventType, payload: Record<string, unknown>, simulated = false): Promise<void> {
  const record = await prisma.webhookEvent.create({
    data: { eventType, payload: JSON.stringify(payload), simulated },
  });

  try {
    switch (eventType) {
      case "CADASTRO":
        await handleCadastro(payload);
        break;
      case "VENDA":
        await handleVenda(payload);
        break;
      case "PRESENCA":
        await handlePresenca(payload);
        break;
      case "RESERVA":
        // TODO: sem o payload real do EVO, nao ha como saber com seguranca
        // se isso e uma reserva feita fora da nossa plataforma (ex.: app
        // do EVO) que precisaria ser espelhada aqui. So registramos o
        // evento por enquanto.
        break;
    }
    await prisma.webhookEvent.update({ where: { id: record.id }, data: { processedAt: new Date() } });
  } catch (err) {
    await prisma.webhookEvent.update({ where: { id: record.id }, data: { error: err instanceof Error ? err.message : String(err) } });
    throw err;
  }
}

async function handleCadastro(payload: Record<string, unknown>): Promise<void> {
  const idMember = Number(payload.idMember);
  if (!idMember) return;
  const existente = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
  if (existente) return;

  const evoMember = await getEvoClient().getMember(idMember);
  if (!evoMember) return;
  const unit = (await prisma.unit.findUnique({ where: { idBranch: evoMember.branchId } })) ?? (await prisma.unit.findFirstOrThrow());

  await prisma.member.create({
    data: {
      unitId: unit.id,
      evoMemberId: evoMember.idMember,
      name: evoMember.name,
      email: evoMember.email,
      passwordHash: "webhook-sem-senha-local",
      birthDate: new Date(evoMember.birthDate),
      active: evoMember.active,
      referralCode: `WH${idMember}`,
    },
  });
}

/**
 * Confirmação de um pagamento (ex.: Pix) chegando por webhook — quando
 * houver plano PRO (ver OPCAO-B.md item 5; até lá, a confirmação é por
 * consulta com intervalo crescente, `jobs/confirmacao-pagamentos.job.ts`).
 * `idSale` aqui pode ser o nosso id local OU o `evoSaleId` (o EVO manda o
 * id dele, não sabemos o nosso) — tenta os dois.
 */
async function handleVenda(payload: Record<string, unknown>): Promise<void> {
  const idSale = String(payload.idSale ?? "");
  if (!idSale) return;

  const sale = await prisma.sale.findFirst({ where: { OR: [{ id: idSale }, { evoSaleId: idSale }] } });
  if (!sale) return;

  await confirmarVendaPaga(sale.id);
}

async function handlePresenca(payload: Record<string, unknown>): Promise<void> {
  const idBooking = String(payload.idBooking ?? "");
  const status = Number(payload.status);
  if (!idBooking || Number.isNaN(status)) return;
  await getEvoClient().setAttendance(idBooking, status === 1 ? 1 : status === 2 ? 2 : 0);
}
