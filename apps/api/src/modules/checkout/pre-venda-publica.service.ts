import { prisma } from "../../lib/prisma.js";
import { toSpDateString } from "../../lib/datetime.js";
import { faseAtual, getFasesConfig, precoVigenteCents, produtoDisponivelNaFase } from "./pricing-phase.service.js";

export type GrupoPlanoPublico = "JA_ALUNO_OVERALL" | "COMBO" | "SO_STUDIO";

export interface PlanoPublicoDTO {
  id: string;
  codigo: string;
  nome: string;
  tipo: "PACOTE_CREDITO" | "PLANO_MENSAL";
  grupo: GrupoPlanoPublico;
  precoCents: number;
  /** Add-on (CC ADDON ...) é cobrança adicional sobre o contrato Overall — mostra o preço como "+R$ X/mês". */
  ehAdicional: boolean;
  creditos: number | null;
  duracaoDias: number | null;
  /** Linha curta, 1 por card (AJUSTES-PREVENDA.md item 3: o texto completo fica só uma vez, em `textoPagamentoDetalhado`). */
  textoPagamento: string;
  /** "Aula avulsa" e "Primeira experiência" pedem destaque e botão próprio, separado da tabela agrupada. */
  destaque: boolean;
}

export interface PreVendaPublicaDTO {
  inauguracaoEm: string;
  faseAtual: "PRE_VENDA" | "INAUGURACAO" | "REGULAR";
  founderLimite: number;
  founderVendidos: number;
  founderVagasRestantes: number;
  planos: PlanoPublicoDTO[];
  textoCombo: string;
  textoPagamentoDetalhado: string;
  fotos: Array<{ id: string; url: string; caption: string | null }>;
}

/**
 * AJUSTES-PREVENDA.md item 2: os grupos da pré-venda não acompanham 1:1 o
 * prefixo do código — "Só studio" reúne tudo que não é add-on nem combo
 * (studio anual/mensal, pacotes, avulsa e a primeira experiência), igual à
 * lista de nomes de exibição que veio junto no mesmo item.
 */
function grupoDoCodigo(code: string): GrupoPlanoPublico {
  if (code.startsWith("CC ADDON")) return "JA_ALUNO_OVERALL";
  if (code.startsWith("CC COMBO")) return "COMBO";
  return "SO_STUDIO";
}

/** AJUSTES-PREVENDA.md item 3: 1 linha curta por card — o texto completo vai 1x só em `textoPagamentoDetalhado`. */
function textoPagamentoCurto(code: string): string {
  if (code.startsWith("CC STUDIO MENSAL")) return "Sem fidelidade, só recorrente.";
  if (code === "CC PACOTE 5") return "Até 2x sem juros.";
  if (code === "CC PACOTE 10") return "Até 3x sem juros.";
  if (code === "CC PACOTE 20") return "Até 5x sem juros.";
  if (code === "CC AVULSA" || code === "CC AVULSA ALUNO") return "Pagamento único.";
  if (code === "CC EXPERIENCIA") return "Pagamento único · 1 por CPF.";
  // ADDON, COMBO e STUDIO ANUAL — contrato anual.
  return "Contrato anual, até 12x sem juros.";
}

/** Só os dois produtos de entrada ("experimentar o studio") pedem card e CTA próprios. */
function ehDestaque(code: string): boolean {
  return code === "CC AVULSA" || code === "CC AVULSA ALUNO" || code === "CC EXPERIENCIA";
}

/** Rota pública (sem login) — só existe 1 unidade hoje, igual a `experimental.service.ts`. */
export async function getPreVendaPublicaPadrao(): Promise<PreVendaPublicaDTO> {
  const unit = await prisma.unit.findFirstOrThrow();
  return getPreVendaPublica(unit.id);
}

export async function getPreVendaPublica(unitId: string): Promise<PreVendaPublicaDTO> {
  const config = await getFasesConfig(unitId);
  const fase = faseAtual(config);

  const [produtos, founderVendidos, fotos] = await Promise.all([
    // AJUSTES-PREVENDA.md item 3: faltavam os pacotes/avulsa/experiência —
    // a consulta só pegava PLANO_MENSAL (os anuais), nunca PACOTE_CREDITO.
    prisma.product.findMany({ where: { unitId, active: true, type: { in: ["PLANO_MENSAL", "PACOTE_CREDITO"] }, code: { not: null } } }),
    prisma.founderSlot.count({ where: { unitId } }),
    prisma.projectPhoto.findMany({ where: { unitId }, orderBy: { order: "asc" } }),
  ]);

  const planos: PlanoPublicoDTO[] = produtos
    .filter((p) => produtoDisponivelNaFase(p, fase))
    .map((p) => ({
      id: p.id,
      codigo: p.code!,
      // AJUSTES-PREVENDA.md item 2: "CC ..." é código interno — mostra o
      // nome de exibição (editável na gestão), nunca o código.
      nome: p.publicName ?? p.name,
      tipo: p.type as "PACOTE_CREDITO" | "PLANO_MENSAL",
      grupo: grupoDoCodigo(p.code!),
      precoCents: precoVigenteCents(p, fase),
      ehAdicional: p.code!.startsWith("CC ADDON"),
      creditos: p.credits,
      duracaoDias: p.durationDays,
      textoPagamento: textoPagamentoCurto(p.code!),
      destaque: ehDestaque(p.code!),
    }))
    // Anuais primeiro, depois pacotes/avulsa/experiência dentro do mesmo grupo "Só studio".
    .sort((a, b) => a.precoCents - b.precoCents);

  return {
    inauguracaoEm: toSpDateString(config.inauguracaoEm),
    faseAtual: fase,
    founderLimite: config.founderLimiteIlimitados,
    founderVendidos,
    founderVagasRestantes: Math.max(0, config.founderLimiteIlimitados - founderVendidos),
    planos,
    textoCombo: "Aulas coletivas, pilates e natação não estão incluídos. As aulas comuns da Overall não entram no studio.",
    textoPagamentoDetalhado:
      "Addon, Combo e Studio Anual: contrato de 12 meses, em até 12x sem juros ou recorrente mensal (+R$ 15/mês). " +
      "Studio Mensal é só no recorrente, sem fidelidade. Pacotes parcelam conforme o card. " +
      "Na pré-venda, a cobrança dos planos anuais só começa na inauguração.",
    fotos: fotos.map((f) => ({ id: f.id, url: f.url, caption: f.caption })),
  };
}
