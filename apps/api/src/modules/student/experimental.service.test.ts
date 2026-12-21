import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures } from "../../test/fixtures.js";
import { agendarAulaExperimental } from "./experimental.service.js";

describe("aula experimental pública", () => {
  it("agenda sem login, cria prospect e reserva de convidado", async () => {
    const { session } = await createBasicFixtures();

    const { idBooking } = await agendarAulaExperimental({
      nome: "Visitante Teste",
      email: "visitante@example.com",
      telefone: "11988887777",
      sessionId: session.id,
    });

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: idBooking } });
    expect(booking.guestEmail).toBe("visitante@example.com");
    expect(booking.source).toBe("EXPERIMENTAL");

    const prospect = await prisma.prospect.findFirst({ where: { email: "visitante@example.com" } });
    expect(prospect?.origin).toBe("EXPERIMENTAL");
  });
});
