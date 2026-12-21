import { randomUUID } from "node:crypto";
import type { CadastroAlunoInput } from "@cycle-club/shared";
import { AppError, ERROR_CODES } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { getEvoClient } from "../../evo/index.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { env } from "../../env.js";
import { logAudit } from "../audit/audit.service.js";
import { generateTwoFactorCode, TWO_FA_EXPIRATION_MINUTES, TWO_FA_MAX_ATTEMPTS } from "./twofactor.js";
import { criarSessaoDireta, type AuthenticatedSubject } from "./auth.service.js";

function soDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

function formatarCpf(digitos: string): string {
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9, 11)}`;
}

/**
 * Cadastro local do aluno (OPCAO-B.md, item 2) — cria uma conta direto no
 * nosso sistema, sem precisar existir no EVO primeiro. Fica pendente até
 * confirmar o e-mail (`confirmarCadastro`), que é quando de fato vinculamos
 * ou criamos no EVO — assim nenhuma conta fake nem chamada ao EVO acontece
 * por um e-mail nunca confirmado.
 */
export async function iniciarCadastro(input: CadastroAlunoInput): Promise<{ cadastroId: string }> {
  const email = input.email.toLowerCase().trim();
  const cpfDigitos = soDigitos(input.cpf);
  if (cpfDigitos.length !== 11) throw AppError.validacao("CPF inválido.");
  const telefoneDigitos = soDigitos(input.telefone);

  const emailEmUso = await prisma.member.findUnique({ where: { email } });
  if (emailEmUso) throw AppError.conflito("Já existe uma conta com esse e-mail.");
  const cadastroPendente = await prisma.signupVerification.findUnique({ where: { email } });
  if (cadastroPendente && cadastroPendente.expiresAt > new Date()) {
    throw AppError.conflito("Já existe um cadastro em andamento para esse e-mail. Confira seu e-mail ou aguarde expirar.");
  }
  // Cadastro anterior expirado com o mesmo e-mail: limpa antes de criar outro (so-email e unique).
  if (cadastroPendente) await prisma.signupVerification.delete({ where: { id: cadastroPendente.id } });

  const code = generateTwoFactorCode();
  const verification = await prisma.signupVerification.create({
    data: {
      name: input.nome,
      email,
      cpf: formatarCpf(cpfDigitos),
      phone: telefoneDigitos,
      birthDate: new Date(input.dataNascimento),
      passwordHash: await hashPassword(input.senha),
      codeHash: await hashPassword(code),
      expiresAt: new Date(Date.now() + TWO_FA_EXPIRATION_MINUTES * 60_000),
    },
  });

  await enviarCodigoCadastro(verification.id, verification.name, verification.email, code);

  return { cadastroId: verification.id };
}

async function enviarCodigoCadastro(cadastroId: string, nome: string, email: string, codigo: string): Promise<void> {
  const unit = await prisma.unit.findFirstOrThrow();
  const { subject, bodyHtml } = await renderTemplate(unit.id, "CADASTRO_CONFIRMACAO", { nome, codigo });
  await getMailer().send({ to: { email, name: nome }, subject, bodyHtml, template: "CADASTRO_CONFIRMACAO" });
  if (env.NODE_ENV === "development") {
    console.log(`[cadastro] Codigo para ${email} (cadastroId ${cadastroId}): ${codigo}`);
  }
}

export async function reenviarCodigoCadastro(cadastroId: string): Promise<void> {
  const verification = await prisma.signupVerification.findUnique({ where: { id: cadastroId } });
  if (!verification || verification.consumedAt) throw AppError.naoEncontrado("Cadastro não encontrado. Comece de novo.");

  const code = generateTwoFactorCode();
  await prisma.signupVerification.update({
    where: { id: cadastroId },
    data: { codeHash: await hashPassword(code), attempts: 0, expiresAt: new Date(Date.now() + TWO_FA_EXPIRATION_MINUTES * 60_000) },
  });
  await enviarCodigoCadastro(cadastroId, verification.name, verification.email, code);
}

/**
 * Confirma o código e SÓ ENTÃO: vincula (ou cria) no EVO e cria a conta
 * local de verdade — nunca antes disso. Loga a pessoa direto (sem exigir
 * 2FA de novo — o código de confirmação do cadastro já fez esse papel).
 */
export async function confirmarCadastro(
  cadastroId: string,
  codigo: string,
  meta: { userAgent?: string; ip?: string },
): Promise<{ auth: AuthenticatedSubject; vinculadoAlunoExistente: boolean }> {
  const verification = await prisma.signupVerification.findUnique({ where: { id: cadastroId } });
  if (!verification || verification.consumedAt) throw AppError.naoEncontrado("Cadastro não encontrado. Comece de novo.");
  if (verification.expiresAt < new Date()) throw AppError.regraNegocio("Código expirado. Peça um novo código.");
  if (verification.attempts >= TWO_FA_MAX_ATTEMPTS) {
    throw new AppError("LIMITE_EXCEDIDO", "Número máximo de tentativas excedido. Comece o cadastro de novo.", 429);
  }

  const ok = await verifyPassword(codigo, verification.codeHash);
  if (!ok) {
    await prisma.signupVerification.update({ where: { id: cadastroId }, data: { attempts: { increment: 1 } } });
    throw new AppError("CODIGO_2FA_INVALIDO", "Código inválido.", 422);
  }

  const unit = await prisma.unit.findFirstOrThrow();
  const evoClient = getEvoClient();
  const cpfDigitos = soDigitos(verification.cpf);
  const existenteNoEvo = await evoClient.findMemberByDocument(cpfDigitos, verification.email);

  let evoMemberId: number;
  if (existenteNoEvo) {
    evoMemberId = existenteNoEvo.idMember;
  } else {
    try {
      const criado = await evoClient.createMember({
        name: verification.name,
        email: verification.email,
        cpf: verification.cpf,
        phone: verification.phone,
        birthDate: verification.birthDate.toISOString().slice(0, 10),
      });
      evoMemberId = criado.idMember;
    } catch (err) {
      // MELHORIAS.md Fase 7 item 3: a falta de permissão "Cliente – Edição"
      // no EVO não é um problema do aluno — registra na auditoria pra
      // gestão ver um aviso claro (em vez de só um cadastro que nunca
      // conclui, sem explicação visível pra quem administra o sistema).
      if (err instanceof AppError && err.code === ERROR_CODES.EVO_PERMISSAO_FALTANDO) {
        await logAudit({
          unitId: unit.id,
          actorType: "SYSTEM",
          actorName: "Cadastro de aluno",
          action: "CRIAR",
          entity: "Member",
          description: `Cadastro de ${verification.name} (${verification.email}) não pôde ser concluído no EVO: ${err.message}`,
        });
      }
      // Não consome o código: a pessoa pode tentar confirmar de novo
      // (mesmo código, dentro da validade) quando o bloqueio for resolvido,
      // sem precisar reenviar e-mail.
      throw AppError.regraNegocio(
        "Não conseguimos concluir seu cadastro agora. Fale com a recepção da Cycle Club para finalizar — pedimos desculpas pelo transtorno.",
      );
    }
  }

  const member = await prisma.member.create({
    data: {
      unitId: unit.id,
      evoMemberId,
      name: verification.name,
      email: verification.email,
      passwordHash: verification.passwordHash,
      cpf: verification.cpf,
      phone: verification.phone,
      birthDate: verification.birthDate,
      active: true,
      referralCode: randomUUID().slice(0, 8).toUpperCase(),
      privacyConsentAt: verification.privacyConsentAt,
    },
  });
  await prisma.signupVerification.delete({ where: { id: cadastroId } });

  const { subject, bodyHtml } = await renderTemplate(unit.id, "BOAS_VINDAS", { nome: member.name });
  await getMailer().send({ to: { email: member.email, name: member.name }, subject, bodyHtml, template: "BOAS_VINDAS" });

  const auth = await criarSessaoDireta(
    { subjectType: "MEMBER", memberId: member.id, role: "ALUNO", name: member.name, email: member.email },
    meta,
    "cadastro confirmado",
  );
  // TAREFA 2 (demo-segunda): sinaliza pro front mostrar "Você já é aluno da
  // Overall!" quando o cadastro só vinculou a um cliente que já existia no
  // EVO (achado por CPF/e-mail), em vez de ter criado um cliente novo lá.
  return { auth, vinculadoAlunoExistente: existenteNoEvo !== null };
}
