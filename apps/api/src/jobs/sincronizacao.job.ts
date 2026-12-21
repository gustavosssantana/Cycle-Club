import { runJob } from "./job-runner.js";
import { sincronizarAgenda } from "../modules/agenda/agenda-sync.service.js";

/**
 * OPCAO-B.md, item 3: copia a grade do EVO pro nosso banco 1x por dia, de
 * madrugada (fuso de São Paulo — a chamada no plano PRO custa metade do
 * preço entre 00h e 6h). Também disparável sob demanda pelo botão
 * "Atualizar grade" na gestão (`POST /gestao/agenda/sincronizar`).
 */
export async function jobSincronizacao(): Promise<void> {
  await runJob("SINCRONIZACAO_EVO", async () => {
    const { criadas, atualizadas, ignoradas } = await sincronizarAgenda();
    return `Grade sincronizada: ${criadas} aula(s) nova(s), ${atualizadas} atualizada(s), ${ignoradas} ignorada(s) (atividade/professor não cadastrado).`;
  });
}
