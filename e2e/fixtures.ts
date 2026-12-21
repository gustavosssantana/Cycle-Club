import { type Page, expect } from "@playwright/test";

// MELHORIAS.md Fase 5: helpers compartilhados pelos specs de `pnpm e2e`.

export const API = "http://localhost:3333";
export const WEB = "http://localhost:3000";

export type Papel = "ALUNO" | "PROFESSOR" | "ADMIN" | "FINANCEIRO";

/** Login pelo atalho de dev (`DEV_SKIP_2FA=true`) — cookie fica no contexto do navegador, compartilhado com `page.goto`. */
export async function loginRapido(page: Page, papel: Papel) {
  const resp = await page.request.post(`${API}/auth/dev/login-rapido`, { data: { papel } });
  expect(resp.ok(), `login-rapido(${papel}) falhou: ${resp.status()}`).toBeTruthy();
}

async function pegarJson<T>(page: Page, url: string): Promise<T | null> {
  const resp = await page.request.get(url);
  if (!resp.ok()) return null;
  return (await resp.json()) as T;
}

function hoje(offsetDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  return d.toISOString().slice(0, 10);
}

interface SessaoAgenda {
  sessionId: string;
  modalidade: string;
  atividade: string;
  professor: string;
  horaInicio: string;
  horaFim: string;
  capacidade: number;
  ocupadas: number;
}

/**
 * Acha uma aula de verdade (próximos 14 dias) pra montar uma URL de detalhe
 * com os parâmetros certos. Começa em "amanhã" (i=1), nunca "hoje" (i=0):
 * uma aula de hoje já pode ter começado a qualquer hora do dia em que o
 * teste rodar, e `criarReserva` recusa reservar aula que já começou — o
 * mesmo motivo documentado em DECISIONS.md pras fixtures de teste da API.
 */
export async function acharSessaoAluno(page: Page): Promise<(SessaoAgenda & { data: string }) | null> {
  for (let i = 1; i <= 14; i++) {
    const dados = await pegarJson<{ itens: SessaoAgenda[] }>(page, `${API}/aluno/agenda?data=${hoje(i)}`);
    if (dados?.itens?.length) return { ...dados.itens[0], data: hoje(i) };
  }
  return null;
}

export async function acharSessaoProfessor(page: Page): Promise<{ sessionId: string } | null> {
  for (let i = 1; i <= 14; i++) {
    const dados = await pegarJson<{ turmas: Array<{ sessionId: string }> }>(page, `${API}/professor/turmas?data=${hoje(i)}`);
    if (dados?.turmas?.length) return dados.turmas[0];
  }
  return null;
}

/**
 * Acha uma aula dada pelo professor de teste (conta `loginRapido("PROFESSOR")`)
 * — não qualquer professor — e devolve os dados já no formato que o aluno
 * usa para reservar. Precisa ser assim porque `/professor/turmas/:id` só
 * mostra a lista de alunos pra quem DÁ aquela aula (dono do dado); se o
 * fluxo de ponta a ponta reservasse uma aula de outro professor, a etapa de
 * marcar presença nunca encontraria a turma. Faz login 2x (como professor,
 * depois como aluno) — chame de novo com `loginRapido` do papel que o teste
 * realmente precisa, depois de usar esta função.
 */
export async function acharSessaoDoProfessorDeTesteParaAluno(page: Page): Promise<(SessaoAgenda & { data: string }) | null> {
  await loginRapido(page, "PROFESSOR");
  for (let i = 1; i <= 14; i++) {
    const data = hoje(i);
    const turmas = await pegarJson<{ turmas: Array<{ sessionId: string }> }>(page, `${API}/professor/turmas?data=${data}`);
    if (!turmas?.turmas?.length) continue;

    await loginRapido(page, "ALUNO");
    const agenda = await pegarJson<{ itens: SessaoAgenda[] }>(page, `${API}/aluno/agenda?data=${data}`);
    const encontrada = agenda?.itens?.find((item) => turmas.turmas.some((t) => t.sessionId === item.sessionId));
    if (encontrada) return { ...encontrada, data };

    await loginRapido(page, "PROFESSOR"); // nada bateu nesse dia — tenta o próximo, de novo como professor
  }
  return null;
}

/**
 * PLANOS.md item 0: a tela de detalhe busca a própria aula pelo id (endpoint
 * `GET /aluno/agenda/:sessionId`) — não lê mais nada da query string.
 */
export function urlDetalheAgenda(sessao: Pick<SessaoAgenda, "sessionId">): string {
  return `/aluno/agenda/${sessao.sessionId}`;
}
