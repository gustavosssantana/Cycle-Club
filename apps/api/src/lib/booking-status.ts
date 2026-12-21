/**
 * MELHORIAS.md Fase 1: fonte única de "quais status de `Booking` contam
 * como vaga ocupada" (tudo, exceto `CANCELADA`) — antes repetido em 11
 * lugares diferentes, e um deles (`relatorio-mensal.job.ts`) tinha
 * esquecido `FALTA_JUSTIFICADA`, fazendo a lotação do relatório mensal
 * divergir silenciosamente do painel/relatórios de ocupação sempre que
 * havia falta justificada no período.
 */
export const ACTIVE_BOOKING_STATUSES: string[] = ["RESERVADA", "PRESENTE", "FALTA", "FALTA_JUSTIFICADA"];
