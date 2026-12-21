/**
 * MELHORIAS.md Fase 1: as duas fórmulas de arredondamento usadas em todo
 * relatório de lotação/avaliação (painel, relatórios de ocupação, de
 * professores, desempenho do professor e o relatório mensal por e-mail)
 * estavam copiadas em 5 lugares — risco de uma divergir da outra (como
 * já aconteceu com `ACTIVE_BOOKING_STATUSES`, ver `booking-status.ts`).
 */

/** Soma de uma proporção (0 a 1) dividida pela quantidade, em % com 1 casa decimal. */
export function percentualComUmaDecimal(soma: number, quantidade: number): number {
  return quantidade > 0 ? Math.round((soma / quantidade) * 1000) / 10 : 0;
}

/** Média de notas (ou qualquer valor), com 1 casa decimal — `null` sem nenhum valor. */
export function mediaComUmaDecimal(soma: number, quantidade: number): number | null {
  return quantidade > 0 ? Math.round((soma / quantidade) * 10) / 10 : null;
}
