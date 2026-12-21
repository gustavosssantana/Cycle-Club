import { z } from "zod";

export const listarAgendaQuerySchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data invalida (use AAAA-MM-DD)."),
  modalidade: z.enum(["BIKE", "HIIT", "BOOTCAMP", "GYM"]).optional(),
});
export type ListarAgendaQuery = z.infer<typeof listarAgendaQuerySchema>;

export const criarReservaSchema = z.object({
  sessionId: z.string().min(1),
  spotNumber: z.number().int().positive().optional(),
  pacoteId: z.string().optional(),
});
export type CriarReservaInput = z.infer<typeof criarReservaSchema>;

export const cancelarReservaSchema = z.object({
  motivo: z.string().max(500).optional(),
});

export const entrarListaEsperaSchema = z.object({
  sessionId: z.string().min(1),
});

export const repetirReservaSchema = z.object({
  sessionId: z.string().min(1),
  spotNumber: z.number().int().positive().optional(),
  semanas: z.number().int().min(1).max(12),
  pacoteId: z.string().optional(),
});
export type RepetirReservaInput = z.infer<typeof repetirReservaSchema>;

export const trazerAmigoSchema = z.object({
  sessionId: z.string().min(1),
  nomeConvidado: z.string().min(2, "Informe o nome do convidado."),
  emailConvidado: z.string().email("Informe um e-mail valido."),
  telefoneConvidado: z.string().min(8, "Informe um telefone valido."),
  spotNumber: z.number().int().positive().optional(),
});
export type TrazerAmigoInput = z.infer<typeof trazerAmigoSchema>;

export const avaliarAulaSchema = z.object({
  nota: z.number().int().min(1).max(5),
  comentario: z.string().max(1000).optional(),
});
export type AvaliarAulaInput = z.infer<typeof avaliarAulaSchema>;

export const aulaExperimentalPublicaSchema = z.object({
  nome: z.string().min(2, "Informe o nome completo."),
  email: z.string().email("Informe um e-mail valido."),
  telefone: z.string().min(8, "Informe um telefone valido."),
  sessionId: z.string().min(1),
});
export type AulaExperimentalPublicaInput = z.infer<typeof aulaExperimentalPublicaSchema>;
