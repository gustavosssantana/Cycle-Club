import type { EmailTemplate } from "@cycle-club/shared";

/**
 * Dados de referencia do seed: catalogo de produtos e textos padrao dos
 * e-mails automaticos. Separado de `seed.ts` so para nao deixar o script
 * principal gigante.
 */

export const ACTIVITIES = [
  { evoActivityId: 1, name: "Bike", modality: "BIKE" as const, color: "#D4F53C" },
  { evoActivityId: 2, name: "HIIT", modality: "HIIT" as const, color: "#F06464" },
  { evoActivityId: 3, name: "Bootcamp", modality: "BOOTCAMP" as const, color: "#FACC15" },
  { evoActivityId: 4, name: "Gym", modality: "GYM" as const, color: "#4ADE80" },
];

/**
 * PLANOS.md item 1/4: tabela oficial de preços enviada pela Flávia em
 * 17/12/2026 (inauguração 06/03/2027, pré-venda até 05/03/2027) — os 14
 * planos/pacotes "CC ..." com as 3 fases de preço. "+89/+99/+119" nos
 * add-on vira só o valor em `priceCents*` (o "+" da tabela é so a notação
 * "cobrança adicional sobre o contrato Overall", explicada no nome/descrição,
 * não uma soma de verdade no nosso sistema — o add-on é vendido e cobrado
 * à parte, no checkout do EVO).
 */
export const PRODUCTS: Array<{
  type: "PACOTE_CREDITO" | "PLANO_MENSAL";
  code: string;
  name: string;
  /** AJUSTES-PREVENDA.md item 2: nome mostrado pro aluno/público — "CC ..." é só pra gestão/EVO. */
  publicName: string;
  description: string;
  priceCents: number;
  priceCentsPreVenda: number | null;
  priceCentsInauguracao: number | null;
  disponivelPreVenda: boolean;
  credits: number | null;
  durationDays: number;
  creditRule: "MENSAL_SEM_ACUMULO" | "UM_POR_DIA" | null;
  requiresOverallContract: boolean;
  maxUsosPorCpf: number | null;
  evoMembershipId: number;
}> = [
  {
    type: "PACOTE_CREDITO",
    code: "CC EXPERIENCIA",
    name: "CC Experiência",
    publicName: "Primeira experiência — 2 aulas",
    description: "Primeira experiência: 2 aulas, válidas por 30 dias — uma vez por CPF.",
    priceCents: 3900,
    priceCentsPreVenda: 3900,
    priceCentsInauguracao: 3900,
    disponivelPreVenda: true,
    credits: 2,
    durationDays: 30,
    creditRule: null,
    requiresOverallContract: false,
    maxUsosPorCpf: 1,
    evoMembershipId: 101,
  },
  {
    type: "PACOTE_CREDITO",
    code: "CC AVULSA",
    name: "CC Avulsa",
    publicName: "Aula avulsa",
    description: "Aula avulsa — para quem não é aluno Overall. 1 aula.",
    priceCents: 5400,
    priceCentsPreVenda: 4900,
    priceCentsInauguracao: 4900,
    disponivelPreVenda: true,
    credits: 1,
    durationDays: 30,
    creditRule: null,
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 102,
  },
  {
    type: "PACOTE_CREDITO",
    code: "CC AVULSA ALUNO",
    name: "CC Avulsa Aluno",
    publicName: "Aula avulsa (aluno Overall)",
    description: "Aula avulsa para aluno Overall. 1 aula.",
    priceCents: 4400,
    priceCentsPreVenda: 3900,
    priceCentsInauguracao: 3900,
    disponivelPreVenda: true,
    credits: 1,
    durationDays: 30,
    creditRule: null,
    requiresOverallContract: true,
    maxUsosPorCpf: null,
    evoMembershipId: 103,
  },
  {
    type: "PACOTE_CREDITO",
    code: "CC PACOTE 5",
    name: "CC Pacote 5",
    publicName: "Pacote 5 aulas",
    description: "5 aulas, válidas por 45 dias.",
    priceCents: 24500,
    priceCentsPreVenda: 19900,
    priceCentsInauguracao: 22500,
    disponivelPreVenda: true,
    credits: 5,
    durationDays: 45,
    creditRule: null,
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 104,
  },
  {
    type: "PACOTE_CREDITO",
    code: "CC PACOTE 10",
    name: "CC Pacote 10",
    publicName: "Pacote 10 aulas",
    description: "10 aulas, válidas por 90 dias.",
    priceCents: 42000,
    priceCentsPreVenda: 34900,
    priceCentsInauguracao: 39000,
    disponivelPreVenda: true,
    credits: 10,
    durationDays: 90,
    creditRule: null,
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 105,
  },
  {
    type: "PACOTE_CREDITO",
    code: "CC PACOTE 20",
    name: "CC Pacote 20",
    publicName: "Pacote 20 aulas",
    description: "20 aulas, válidas por 180 dias.",
    priceCents: 72000,
    priceCentsPreVenda: 59900,
    priceCentsInauguracao: 68000,
    disponivelPreVenda: true,
    credits: 20,
    durationDays: 180,
    creditRule: null,
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 106,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC ADDON 4",
    name: "CC Addon 4",
    publicName: "4 aulas por mês",
    description: "Aluno Overall + 4 aulas/mês no studio (contrato anual) — cobrança adicional sobre o contrato Overall.",
    priceCents: 11900,
    priceCentsPreVenda: 8900,
    priceCentsInauguracao: 9900,
    disponivelPreVenda: true,
    credits: 4,
    durationDays: 365,
    creditRule: "MENSAL_SEM_ACUMULO",
    requiresOverallContract: true,
    maxUsosPorCpf: null,
    evoMembershipId: 201,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC ADDON 8",
    name: "CC Addon 8 ★",
    publicName: "8 aulas por mês ★",
    description: "Aluno Overall + 8 aulas/mês no studio (contrato anual) — cobrança adicional sobre o contrato Overall.",
    priceCents: 19900,
    priceCentsPreVenda: 15900,
    priceCentsInauguracao: 17900,
    disponivelPreVenda: true,
    credits: 8,
    durationDays: 365,
    creditRule: "MENSAL_SEM_ACUMULO",
    requiresOverallContract: true,
    maxUsosPorCpf: null,
    evoMembershipId: 202,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC ADDON ILIM",
    name: "CC Addon Ilimitado",
    publicName: "Ilimitado (1 aula/dia)",
    description: "Aluno Overall + studio ilimitado, 1 aula/dia (contrato anual) — cobrança adicional sobre o contrato Overall.",
    priceCents: 27900,
    priceCentsPreVenda: 21900,
    priceCentsInauguracao: 24900,
    disponivelPreVenda: true,
    credits: null,
    durationDays: 365,
    creditRule: "UM_POR_DIA",
    requiresOverallContract: true,
    maxUsosPorCpf: null,
    evoMembershipId: 203,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC COMBO 4",
    name: "CC Combo 4",
    publicName: "Musculação + 4 aulas/mês",
    description: "Musculação Overall + 4 aulas/mês no studio (contrato anual).",
    priceCents: 41700,
    priceCentsPreVenda: 38700,
    priceCentsInauguracao: 39700,
    disponivelPreVenda: true,
    credits: 4,
    durationDays: 365,
    creditRule: "MENSAL_SEM_ACUMULO",
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 204,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC COMBO 8",
    name: "CC Combo 8",
    publicName: "Musculação + 8 aulas/mês",
    description: "Musculação Overall + 8 aulas/mês no studio (contrato anual).",
    priceCents: 49700,
    priceCentsPreVenda: 45700,
    priceCentsInauguracao: 47700,
    disponivelPreVenda: true,
    credits: 8,
    durationDays: 365,
    creditRule: "MENSAL_SEM_ACUMULO",
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 205,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC COMBO ILIM",
    name: "CC Combo Ilimitado ★",
    publicName: "Musculação + studio ilimitado ★",
    description: "Musculação Overall + studio ilimitado, 1 aula/dia (contrato anual).",
    priceCents: 57700,
    priceCentsPreVenda: 51700,
    priceCentsInauguracao: 54700,
    disponivelPreVenda: true,
    credits: null,
    durationDays: 365,
    creditRule: "UM_POR_DIA",
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 206,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC STUDIO ANUAL",
    name: "CC Studio Anual",
    publicName: "Anual ilimitado",
    description: "Só studio, ilimitado (1 aula/dia), fidelidade de 12 meses.",
    priceCents: 39900,
    priceCentsPreVenda: 31900,
    priceCentsInauguracao: 34900,
    disponivelPreVenda: true,
    credits: null,
    durationDays: 365,
    creditRule: "UM_POR_DIA",
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 207,
  },
  {
    type: "PLANO_MENSAL",
    code: "CC STUDIO MENSAL",
    name: "CC Studio Mensal",
    publicName: "Mensal sem fidelidade",
    description: "Só studio, ilimitado (1 aula/dia), sem fidelidade — só no recorrente mensal. Não vendido na pré-venda.",
    priceCents: 44900,
    priceCentsPreVenda: null,
    priceCentsInauguracao: 39900,
    disponivelPreVenda: false,
    credits: null,
    durationDays: 30,
    creditRule: "UM_POR_DIA",
    requiresOverallContract: false,
    maxUsosPorCpf: null,
    evoMembershipId: 208,
  },
];

export const EMAIL_TEMPLATES: Record<EmailTemplate, { subject: string; bodyHtml: string }> = {
  CONFIRMACAO_RESERVA: {
    subject: "Reserva confirmada — {{aula}}",
    // PLANOS.md item 2: aviso "chegue 15 min antes" na confirmação da reserva.
    bodyHtml:
      "<p>Olá {{nome}},</p><p>Sua vaga em <strong>{{aula}}</strong> no dia {{data}} às {{hora}}{{bikeTexto}} está confirmada.</p><p>Chegue 15 min antes do horário.</p>",
  },
  CANCELAMENTO_RESERVA: {
    subject: "Reserva cancelada — {{aula}}",
    bodyHtml: "<p>Olá {{nome}},</p><p>Sua reserva em {{aula}} no dia {{data}} às {{hora}}{{bikeTexto}} foi cancelada.</p>",
  },
  CONFIRMACAO_COMPRA: {
    subject: "Compra confirmada — Cycle Club",
    bodyHtml: "<p>Olá {{nome}},</p><p>Recebemos sua compra de {{produto}} no valor de {{valor}}. Obrigado!</p>",
  },
  BOAS_VINDAS: {
    subject: "Bem-vindo(a) ao Cycle Club!",
    bodyHtml: "<p>Olá {{nome}},</p><p>Seja bem-vindo(a) ao Cycle Club. Estamos muito felizes em ter você com a gente!</p>",
  },
  LEMBRETE_AULA: {
    subject: "Sua aula é em breve — {{aula}}",
    // PLANOS.md item 2: aviso "chegue 15 min antes" também no lembrete.
    bodyHtml: "<p>Olá {{nome}},</p><p>Sua aula de {{aula}} começa às {{hora}}. Chegue 15 min antes. Até já!</p>",
  },
  VAGA_LISTA_ESPERA: {
    subject: "Abriu uma vaga para você!",
    bodyHtml: "<p>Olá {{nome}},</p><p>Abriu uma vaga em {{aula}} ({{data}} às {{hora}}). Você tem {{minutos}} minutos para confirmar.</p>",
  },
  CARRINHO_ABANDONADO: {
    subject: "Você esqueceu algo no seu carrinho",
    bodyHtml: "<p>Olá {{nome}},</p><p>Você tem itens no seu carrinho esperando por você. Finalize sua compra quando quiser!</p>",
  },
  CREDITO_ACABANDO: {
    subject: "Seu último crédito está chegando",
    bodyHtml: "<p>Olá {{nome}},</p><p>Você tem apenas 1 crédito restante. Que tal garantir mais aulas?</p>",
  },
  CREDITO_VENCENDO: {
    subject: "Seus créditos vencem em breve",
    bodyHtml: "<p>Olá {{nome}},</p><p>Seus créditos vencem em {{dias}} dias. Aproveite antes que acabem!</p>",
  },
  REATIVACAO: {
    subject: "Estamos com saudade, {{nome}}!",
    bodyHtml: "<p>Olá {{nome}},</p><p>Faz tempo que não te vemos por aqui. Use o cupom {{cupom}} e volte a treinar com a gente!</p>",
  },
  POS_EXPERIMENTAL_D1: {
    subject: "O que você achou da sua aula experimental?",
    bodyHtml: "<p>Olá {{nome}},</p><p>Esperamos que tenha gostado da sua aula experimental. Vamos continuar juntos?</p>",
  },
  POS_EXPERIMENTAL_D3: {
    subject: "Ainda dá tempo de continuar com a gente",
    bodyHtml: "<p>Olá {{nome}},</p><p>Separamos planos especiais para você continuar treinando no Cycle Club.</p>",
  },
  POS_EXPERIMENTAL_D7: {
    subject: "Última chance: condição especial para você",
    bodyHtml: "<p>Olá {{nome}},</p><p>Essa é sua última lembrança sobre as condições especiais de boas-vindas.</p>",
  },
  MARCO_AULAS: {
    subject: "Parabéns pela sua {{marco}}ª aula!",
    bodyHtml: "<p>Olá {{nome}},</p><p>Você acabou de completar sua {{marco}}ª aula com a gente. Muito orgulho de você!</p>",
  },
  ANIVERSARIO: {
    subject: "Feliz aniversário, {{nome}}! 🎉",
    bodyHtml: "<p>Olá {{nome}},</p><p>A equipe Cycle Club deseja um feliz aniversário! Um presente para você: cupom {{cupom}}.</p>",
  },
  RELATORIO_MENSAL: {
    subject: "Relatório mensal — {{mes}}",
    bodyHtml: "<p>Receita: {{receita}}</p><p>Lotação média: {{lotacao}}</p><p>Novos alunos: {{novosAlunos}}</p><p>Alunos sumidos: {{sumidos}}</p>",
  },
  CODIGO_2FA: {
    subject: "Seu código de verificação: {{codigo}}",
    bodyHtml: "<p>Olá {{nome}},</p><p>Seu código de verificação é <strong>{{codigo}}</strong>. Ele expira em 10 minutos.</p>",
  },
  REDEFINIR_SENHA: {
    subject: "Redefinição de senha",
    bodyHtml:
      "<p>Olá {{nome}},</p><p>Sua nova senha temporária é <strong>{{senhaTemporaria}}</strong>. Troque-a assim que entrar. Se não foi você quem pediu, ignore este e-mail.</p>",
  },
  CADASTRO_CONFIRMACAO: {
    subject: "Confirme seu cadastro — código {{codigo}}",
    bodyHtml: "<p>Olá {{nome}},</p><p>Seu código para confirmar o cadastro é <strong>{{codigo}}</strong>. Ele expira em 10 minutos.</p>",
  },
  DISPARO_MANUAL: {
    subject: "{{assunto}}",
    bodyHtml: "{{corpo}}",
  },
};

export const NOMES = [
  "Ana", "Bruno", "Carla", "Daniel", "Eduarda", "Felipe", "Gabriela", "Henrique",
  "Isabela", "João", "Karina", "Lucas", "Mariana", "Nicolas", "Otávio", "Patrícia",
  "Rafael", "Sabrina", "Thiago", "Vanessa", "Wagner", "Yasmin", "André", "Beatriz",
  "Caio", "Débora", "Enzo", "Fernanda", "Gustavo", "Helena", "Igor", "Juliana",
  "Kevin", "Larissa", "Marcelo", "Natália", "Paulo", "Renata", "Samuel", "Tatiane",
  "Vinícius", "Camila", "Diego", "Elaine", "Felipe", "Giovana", "Hugo", "Ingrid",
  "Jorge", "Letícia", "Marcos", "Nayara", "Pedro", "Priscila", "Rodrigo", "Simone",
  "Tiago", "Viviane", "William", "Amanda",
];

export const SOBRENOMES = [
  "Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira",
  "Lima", "Gomes", "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes",
  "Soares", "Fernandes", "Vieira", "Barbosa", "Rocha", "Dias", "Monteiro", "Cardoso",
  "Teixeira", "Moreira", "Correia", "Pinto", "Nascimento", "Araujo",
];

export const COMENTARIOS_AVALIACAO = [
  "Aula incrível, professor muito atencioso!",
  "Música boa e ritmo perfeito.",
  "Senti bastante o treino hoje, adorei!",
  "Poderia ter mais vagas, estava bem cheia.",
  "Melhor aula da semana!",
  "",
  "",
];
