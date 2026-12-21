import { z } from "zod";
import { USER_ROLES } from "../enums.js";

export const loginRapidoDevSchema = z.object({
  papel: z.enum(USER_ROLES),
});
export type LoginRapidoDevInput = z.infer<typeof loginRapidoDevSchema>;

export const alunoLoginSchema = z.object({
  email: z.string().email("Informe um e-mail valido."),
  senha: z.string().min(1, "Informe a senha."),
});
export type AlunoLoginInput = z.infer<typeof alunoLoginSchema>;

export const staffLoginSchema = z.object({
  email: z.string().email("Informe um e-mail valido."),
  senha: z.string().min(1, "Informe a senha."),
});
export type StaffLoginInput = z.infer<typeof staffLoginSchema>;

export const verificar2faSchema = z.object({
  loginTicketId: z.string().min(1),
  codigo: z.string().length(6, "O codigo tem 6 digitos."),
  // EVO-CLIENTE.md item 7: "lembrar este aparelho por 30 dias" — pula o
  // 2FA nesse mesmo navegador por 30 dias, revogavel a qualquer momento.
  lembrarAparelho: z.boolean().optional(),
});
export type Verificar2faInput = z.infer<typeof verificar2faSchema>;

export const reenviar2faSchema = z.object({
  loginTicketId: z.string().min(1),
});

export const esqueciSenhaSchema = z.object({
  email: z.string().email("Informe um e-mail valido."),
});
export type EsqueciSenhaInput = z.infer<typeof esqueciSenhaSchema>;

/**
 * OPCAO-B.md, item 2 — cadastro local do aluno. CPF e telefone só com
 * dígitos (a formatação é cosmética do front); `dataNascimento` em
 * AAAA-MM-DD.
 */
export const cadastroAlunoSchema = z.object({
  nome: z.string().min(2, "Informe o nome completo."),
  email: z.string().email("Informe um e-mail valido."),
  senha: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
  // Aceita com ou sem pontuação (o front pode mandar formatado) — o
  // service normaliza pra só dígitos e valida a quantidade.
  cpf: z.string().min(11, "Informe um CPF válido."),
  telefone: z.string().min(10, "Informe um telefone com DDD."),
  dataNascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data de nascimento."),
  // SEGURANCA.md item A12 (LGPD): aceite explícito da política de
  // privacidade no cadastro — sem isso, não dá pra criar a conta.
  aceitouPoliticaPrivacidade: z.literal(true, {
    message: "É preciso aceitar a política de privacidade para se cadastrar.",
  }),
});
export type CadastroAlunoInput = z.infer<typeof cadastroAlunoSchema>;

export const confirmarCadastroSchema = z.object({
  cadastroId: z.string().min(1),
  codigo: z.string().length(6, "O codigo tem 6 digitos."),
});
export type ConfirmarCadastroInput = z.infer<typeof confirmarCadastroSchema>;

export const reenviarCadastroSchema = z.object({
  cadastroId: z.string().min(1),
});
export type ReenviarCadastroInput = z.infer<typeof reenviarCadastroSchema>;

export const criarUsuarioStaffSchema = z.object({
  nome: z.string().min(2, "Informe o nome completo."),
  email: z.string().email("Informe um e-mail valido."),
  papel: z.enum(["PROFESSOR", "ADMIN", "FINANCEIRO"]),
  senha: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});
export type CriarUsuarioStaffInput = z.infer<typeof criarUsuarioStaffSchema>;

export const atualizarUsuarioStaffSchema = z.object({
  nome: z.string().min(2).optional(),
  email: z.string().email().optional(),
  papel: z.enum(["PROFESSOR", "ADMIN", "FINANCEIRO"]).optional(),
  ativo: z.boolean().optional(),
});
export type AtualizarUsuarioStaffInput = z.infer<typeof atualizarUsuarioStaffSchema>;

/**
 * REDESIGN-4.md item 2: tema Dia/Noite persistido na conta de quem está
 * logado (além do localStorage do aparelho).
 */
export const atualizarTemaSchema = z.object({
  tema: z.enum(["dia", "noite"]),
});
export type AtualizarTemaInput = z.infer<typeof atualizarTemaSchema>;
