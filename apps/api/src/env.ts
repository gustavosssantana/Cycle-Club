import "dotenv/config";
import { z } from "zod";

/**
 * Validacao das variaveis de ambiente. Falha rapido (e com mensagem clara)
 * se algo essencial estiver faltando, em vez de deixar o erro aparecer
 * depois, em runtime, num lugar confuso.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(16, "SESSION_SECRET deve ter pelo menos 16 caracteres."),
  APP_URL: z.string().url().default("http://localhost:3000"),
  API_PORT: z.coerce.number().int().positive().default(3333),

  EVO_MODE: z.enum(["mock", "live"]).default("mock"),
  EVO_DNS: z.string().optional().default(""),
  EVO_SECRET_KEY: z.string().optional().default(""),
  EVO_BASE_URL: z.string().default("https://evo-integracao-api.w12app.com.br"),
  // Plano gratuito do cliente no EVO: 100 chamadas/dia, dividido com outras 3
  // integrações. Trava bem abaixo disso por segurança (EVO.md, Etapa 1).
  EVO_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  // Mesmo plano gratuito: 1.000 chamadas/mês. Só pra mostrar o contador do
  // mês na área Dev (OPCAO-B.md item 8) — não é uma trava (a diária já
  // protege bem abaixo disso).
  EVO_MONTHLY_LIMIT: z.coerce.number().int().positive().default(1000),

  // SEGURANCA.md item A9: segredo que só nós e o EVO conhecemos, pra provar
  // que uma chamada em POST /webhooks/evo realmente veio do EVO (sem isso,
  // qualquer um na internet podia mandar "VENDA paga" pra uma venda Pix
  // pendente e ganhar crédito sem pagar). Vai embutido na URL cadastrada no
  // EVO (`?secret=...`), já que ainda não vimos se o EVO assina o payload.
  EVO_WEBHOOK_SECRET: z.string().optional().default(""),

  MAIL_MODE: z.enum(["dev", "resend"]).default("dev"),
  RESEND_API_KEY: z.string().optional().default(""),
  MAIL_FROM: z.string().default("Cycle Club <naoresponda@cycleclub.com.br>"),

  // Atalho de login so para teste manual (EVO.md, Etapa 5): pula senha e 2FA
  // e loga direto numa conta de teste de cada perfil. So funciona quando
  // NODE_ENV=development E esta flag estiver ligada — as duas condicoes sao
  // checadas sempre juntas (nunca so uma), para nunca existir um jeito de
  // pular o 2FA em produção.
  DEV_SKIP_2FA: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

// Hospedagens como o Render definem a porta sozinhas via `PORT` (não
// `API_PORT`) — sem isso, o servidor subiria numa porta que o roteador
// deles não espera. Só entra em ação quando `API_PORT` não foi definida.
const rawEnv = process.env.API_PORT ? process.env : { ...process.env, API_PORT: process.env.PORT };
const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  console.error("Variaveis de ambiente invalidas:", parsed.error.flatten().fieldErrors);
  throw new Error("Configuracao de ambiente invalida. Verifique o arquivo .env.");
}

export const env = parsed.data;
