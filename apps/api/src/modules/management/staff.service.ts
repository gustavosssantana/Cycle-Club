import type { AtualizarUsuarioStaffInput, CriarUsuarioStaffInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/password.js";

// SEGURANCA.md item A11: segredo nunca em resposta — nem como hash. Sem
// `select` explícito, `prisma.staffUser.*` devolve a linha inteira,
// `passwordHash` incluído, direto pra tela de Equipe da gestão.
const STAFF_SEM_SENHA = { id: true, name: true, email: true, role: true, active: true, createdAt: true } as const;

async function nextEvoEmployeeId(): Promise<number> {
  const max = await prisma.staffUser.aggregate({ _max: { evoEmployeeId: true } });
  return (max._max.evoEmployeeId ?? 500) + 1;
}

export async function listarEquipe(unitId: string) {
  return prisma.staffUser.findMany({ where: { unitId }, orderBy: { name: "asc" }, select: STAFF_SEM_SENHA });
}

export async function criarUsuarioStaff(unitId: string, input: CriarUsuarioStaffInput) {
  const existente = await prisma.staffUser.findUnique({ where: { email: input.email.toLowerCase() } });
  if (existente) throw AppError.conflito("Já existe uma conta com esse e-mail.");

  return prisma.staffUser.create({
    data: {
      unitId,
      evoEmployeeId: await nextEvoEmployeeId(),
      name: input.nome,
      email: input.email.toLowerCase(),
      passwordHash: await hashPassword(input.senha),
      role: input.papel,
    },
    select: STAFF_SEM_SENHA,
  });
}

export async function atualizarUsuarioStaff(unitId: string, staffId: string, input: AtualizarUsuarioStaffInput) {
  const staff = await prisma.staffUser.findUnique({ where: { id: staffId } });
  if (!staff || staff.unitId !== unitId) throw AppError.naoEncontrado("Usuário não encontrado.");

  return prisma.staffUser.update({
    where: { id: staffId },
    data: { name: input.nome, email: input.email?.toLowerCase(), role: input.papel, active: input.ativo },
    select: STAFF_SEM_SENHA,
  });
}
