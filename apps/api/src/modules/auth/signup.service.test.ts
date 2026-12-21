import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { mockEvoClient } from "../../evo/mock-evo-client.js";
import { uniqueSuffix } from "../../test/fixtures.js";
import { SESSION_COOKIE } from "./session.js";

async function readLastCode(email: string, template: string): Promise<string> {
  const message = await prisma.emailMessage.findFirst({ where: { toEmail: email, template }, orderBy: { sentAt: "desc" } });
  const match = message?.bodyHtml.match(/\b(\d{6})\b/);
  if (!match) throw new Error("Código não encontrado na Caixa de e-mails (dev).");
  return match[1];
}

/**
 * Cadastro local do aluno (OPCAO-B.md, item 2) — login 100% local, sem
 * `authenticateMember` no EVO; cadastro só vincula/cria no EVO depois do
 * código de confirmação por e-mail, nunca antes.
 */
describe("cadastro local do aluno", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  function payloadNovo() {
    const n = uniqueSuffix();
    return {
      nome: "Aluno Novo",
      email: `aluno.novo.${n}@example.com`,
      senha: "SenhaForte123",
      cpf: String(n).padStart(11, "9"),
      telefone: "11999990000",
      dataNascimento: "1995-03-20",
      aceitouPoliticaPrivacidade: true as const,
    };
  }

  it("cadastra, confirma com o código e já loga — e NÃO cria o Member antes de confirmar", async () => {
    const payload = payloadNovo();
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    expect(cadastro.statusCode).toBe(201);
    const { cadastroId } = cadastro.json();

    const antes = await prisma.member.findUnique({ where: { email: payload.email } });
    expect(antes).toBeNull();

    const codigo = await readLastCode(payload.email, "CADASTRO_CONFIRMACAO");
    const confirmar = await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo } });
    expect(confirmar.statusCode).toBe(200);
    expect(confirmar.json().role).toBe("ALUNO");
    expect(confirmar.json().vinculadoAlunoExistente).toBe(false); // CPF novo: não existia no EVO (TAREFA 2)

    const member = await prisma.member.findUnique({ where: { email: payload.email } });
    expect(member).toBeTruthy();
    expect(member!.evoMemberId).toBeGreaterThanOrEqual(800_000); // criado no EVO (mock) — não existia lá antes

    const cookie = confirmar.cookies.find((c) => c.name === SESSION_COOKIE);
    const me = await app.inject({ method: "GET", url: "/auth/me", cookies: { [SESSION_COOKIE]: cookie!.value } });
    expect(me.statusCode).toBe(200);
  });

  it("quando CPF/e-mail já existe no EVO, vincula o evoMemberId existente em vez de criar outro", async () => {
    const payload = {
      nome: "Roberta Lima",
      email: "roberta.lima@example.com", // já está no EVO_DIRECTORY_MOCK
      senha: "SenhaForte123",
      cpf: "11122233344",
      telefone: "11988887777",
      dataNascimento: "1988-05-12",
      aceitouPoliticaPrivacidade: true as const,
    };
    // E-mail fixo de propósito (tem que bater com o EVO_DIRECTORY_MOCK) —
    // limpa antes, pra rodar várias vezes no mesmo banco de teste.
    await prisma.member.deleteMany({ where: { email: payload.email } });
    await prisma.signupVerification.deleteMany({ where: { email: payload.email } });
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    const { cadastroId } = cadastro.json();
    const codigo = await readLastCode(payload.email, "CADASTRO_CONFIRMACAO");
    const confirmar = await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo } });

    const member = await prisma.member.findUnique({ where: { email: payload.email } });
    expect(member?.evoMemberId).toBe(900_001); // idMember do EVO_DIRECTORY_MOCK, não um novo
    expect(confirmar.json().vinculadoAlunoExistente).toBe(true); // TAREFA 2: front mostra "Você já é aluno da Overall!"
  });

  it("procura CPF/e-mail no EVO só 1 vez por cadastro (confirmação), não repete em reenvio (TAREFA 2)", async () => {
    const spy = vi.spyOn(mockEvoClient, "findMemberByDocument");
    const payload = payloadNovo();
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    const { cadastroId } = cadastro.json();
    expect(spy).not.toHaveBeenCalled(); // nenhuma chamada ao EVO antes de confirmar o e-mail

    await app.inject({ method: "POST", url: "/auth/aluno/cadastro/reenviar", payload: { cadastroId } });
    expect(spy).not.toHaveBeenCalled(); // reenviar código também não consulta o EVO

    const codigo = await readLastCode(payload.email, "CADASTRO_CONFIRMACAO");
    await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo } });
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("recusa cadastro com e-mail já em uso", async () => {
    const payload = payloadNovo();
    await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });

    const duplicado = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    expect(duplicado.statusCode).toBe(409);
  });

  it("código errado 5 vezes bloqueia a 6a tentativa", async () => {
    const payload = payloadNovo();
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    const { cadastroId } = cadastro.json();

    for (let i = 0; i < 5; i++) {
      const errado = await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo: "000000" } });
      expect(errado.statusCode).toBe(422);
    }
    const bloqueado = await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo: "000000" } });
    expect(bloqueado.statusCode).toBe(429);
  });

  it("login do aluno não chama authenticateMember no EVO (100% local, OPCAO-B.md item 1)", async () => {
    const payload = payloadNovo();
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    const { cadastroId } = cadastro.json();
    const codigo = await readLastCode(payload.email, "CADASTRO_CONFIRMACAO");
    await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo } });

    const spy = vi.spyOn(mockEvoClient, "authenticateMember");
    const login = await app.inject({ method: "POST", url: "/auth/aluno/login", payload: { email: payload.email, senha: payload.senha } });
    expect(login.statusCode).toBe(200);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("'esqueci a senha' é local: não chama o EVO, a senha antiga para de funcionar e a nova funciona", async () => {
    const payload = payloadNovo();
    const cadastro = await app.inject({ method: "POST", url: "/auth/aluno/cadastro", payload });
    const { cadastroId } = cadastro.json();
    const codigo = await readLastCode(payload.email, "CADASTRO_CONFIRMACAO");
    await app.inject({ method: "POST", url: "/auth/aluno/cadastro/confirmar", payload: { cadastroId, codigo } });

    const spyReset = vi.spyOn(mockEvoClient, "resetPassword");
    await app.inject({ method: "POST", url: "/auth/aluno/esqueci-senha", payload: { email: payload.email } });
    expect(spyReset).not.toHaveBeenCalled();
    spyReset.mockRestore();

    const senhaAntiga = await app.inject({ method: "POST", url: "/auth/aluno/login", payload: { email: payload.email, senha: payload.senha } });
    expect(senhaAntiga.statusCode).toBe(401);

    const mensagem = await prisma.emailMessage.findFirst({ where: { toEmail: payload.email, template: "REDEFINIR_SENHA" }, orderBy: { sentAt: "desc" } });
    const senhaNova = mensagem!.bodyHtml.match(/Cc\d{6}/)![0];

    const comSenhaNova = await app.inject({ method: "POST", url: "/auth/aluno/login", payload: { email: payload.email, senha: senhaNova } });
    expect(comSenhaNova.statusCode).toBe(200);
  });
});
