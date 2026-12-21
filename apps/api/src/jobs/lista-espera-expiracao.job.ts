import { prisma } from "../lib/prisma.js";
import { promoverListaEspera } from "../modules/agenda/booking.service.js";
import { runJob } from "./job-runner.js";

/** Expira convocacoes da lista de espera nao confirmadas a tempo (secao 6.4.3). */
export async function jobListaEsperaExpiracao(): Promise<void> {
  await runJob("LISTA_ESPERA_EXPIRACAO", async () => {
    const expiradas = await prisma.waitlistEntry.findMany({
      where: { status: "CONVOCADO", respondsBy: { lt: new Date() } },
    });

    for (const entry of expiradas) {
      await prisma.waitlistEntry.update({ where: { id: entry.id }, data: { status: "EXPIRADO" } });
      await promoverListaEspera(entry.sessionId);
    }

    return `${expiradas.length} convocação(ões) expirada(s)`;
  });
}
