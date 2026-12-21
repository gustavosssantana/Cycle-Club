import { z } from "zod";

export const adicionarAoCarrinhoSchema = z.object({
  produtoId: z.string().min(1),
  quantidade: z.number().int().positive().default(1),
});
export type AdicionarAoCarrinhoInput = z.infer<typeof adicionarAoCarrinhoSchema>;

export const aplicarCupomSchema = z.object({
  codigo: z.string().min(1, "Informe o codigo do cupom."),
});
export type AplicarCupomInput = z.infer<typeof aplicarCupomSchema>;

export const finalizarCompraSchema = z.object({
  metodoPagamento: z.enum(["PIX", "CARTAO"]),
  codigoIndicacao: z.string().optional(),
  cartao: z
    .object({
      numeroMascarado: z.string().min(4),
      nomeTitular: z.string().min(2),
      validade: z.string().min(4),
      // Nunca armazenamos numero completo ou CVV: no modo mock simulamos a
      // aprovacao; no modo live, a tokenizacao e feita pelo gateway do EVO.
    })
    .optional(),
});
export type FinalizarCompraInput = z.infer<typeof finalizarCompraSchema>;

export const pedirSuspensaoSchema = z.object({
  memberMembershipId: z.string().min(1),
  dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  motivo: z.string().min(2, "Informe o motivo da suspensao."),
});
export type PedirSuspensaoInput = z.infer<typeof pedirSuspensaoSchema>;

export const criarCupomSchema = z.object({
  codigo: z.string().min(3).toUpperCase(),
  tipo: z.enum(["PERCENTUAL", "VALOR_FIXO"]),
  valor: z.number().positive(),
  validoAte: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  limiteUso: z.number().int().positive(),
});
export type CriarCupomInput = z.infer<typeof criarCupomSchema>;

export const atualizarCupomSchema = z.object({
  ativo: z.boolean().optional(),
  validoAte: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limiteUso: z.number().int().positive().optional(),
});
export type AtualizarCupomInput = z.infer<typeof atualizarCupomSchema>;

export const criarEventoEspecialSchema = z.object({
  nome: z.string().min(2),
  descricao: z.string().max(2000).optional(),
  modalidade: z.enum(["BIKE", "HIIT", "BOOTCAMP", "GYM"]),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFim: z.string().regex(/^\d{2}:\d{2}$/),
  professorId: z.string().min(1),
  capacidade: z.number().int().positive(),
  preco: z.number().min(0),
});
export type CriarEventoEspecialInput = z.infer<typeof criarEventoEspecialSchema>;
