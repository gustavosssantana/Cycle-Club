import { describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { toSpDateString } from "../lib/datetime.js";
import { createBasicFixtures, createTestUnit, uniqueSuffix } from "../test/fixtures.js";
import { mockEvoClient } from "./mock-evo-client.js";

describe("MockEvoClient", () => {
  describe("authenticateMember", () => {
    it("autentica com a senha correta", async () => {
      const { member1 } = await createBasicFixtures();
      const result = await mockEvoClient.authenticateMember(member1.email, "Senha123!");
      expect(result?.idMember).toBe(member1.evoMemberId);
      expect(result?.email).toBe(member1.email);
    });

    it("retorna null com a senha errada", async () => {
      const { member1 } = await createBasicFixtures();
      const result = await mockEvoClient.authenticateMember(member1.email, "senha-errada");
      expect(result).toBeNull();
    });

    it("retorna null para e-mail inexistente", async () => {
      const result = await mockEvoClient.authenticateMember("ninguem@example.com", "qualquer");
      expect(result).toBeNull();
    });
  });

  describe("book / cancelBooking", () => {
    it("reserva uma bike livre e a reflete em listUnavailableSpots", async () => {
      const { member1, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);

      const result = await mockEvoClient.book(session.evoConfigurationId, date, 1, member1.evoMemberId);
      expect(result.idBooking).toBeTruthy();

      const unavailable = await mockEvoClient.listUnavailableSpots(session.evoConfigurationId, date);
      expect(unavailable).toEqual([{ slotNumber: 1, reason: "OCUPADA" }]);
    });

    it("nao deixa reservar a mesma bike duas vezes na mesma aula", async () => {
      const { member1, member2, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);

      await mockEvoClient.book(session.evoConfigurationId, date, 1, member1.evoMemberId);
      await expect(mockEvoClient.book(session.evoConfigurationId, date, 1, member2.evoMemberId)).rejects.toThrow();
    });

    it("nao deixa reservar a bike do professor (EVO-CLIENTE.md item 3)", async () => {
      const { unit, member1, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);
      const numeroProfessor = uniqueSuffix();
      await prisma.roomSpot.create({ data: { unitId: unit.id, number: numeroProfessor, row: 0, col: 1, isProfessorSpot: true } });

      await expect(mockEvoClient.book(session.evoConfigurationId, date, numeroProfessor, member1.evoMemberId)).rejects.toThrow(
        /bike do professor/,
      );
    });

    it("libera a bike depois do cancelamento", async () => {
      const { member1, member2, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);

      const booking = await mockEvoClient.book(session.evoConfigurationId, date, 1, member1.evoMemberId);
      await mockEvoClient.cancelBooking(booking.idBooking, member1.evoMemberId);

      // Depois do cancelamento, outro aluno consegue reservar a mesma bike.
      await expect(mockEvoClient.book(session.evoConfigurationId, date, 1, member2.evoMemberId)).resolves.toBeTruthy();
    });

    it("recusa reserva quando a aula esta lotada", async () => {
      const { member1, member2, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);

      await mockEvoClient.book(session.evoConfigurationId, date, 1, member1.evoMemberId);
      await mockEvoClient.book(session.evoConfigurationId, date, 2, member2.evoMemberId);

      const { member1: member3 } = await createBasicFixtures();
      await expect(mockEvoClient.book(session.evoConfigurationId, date, undefined, member3.evoMemberId)).rejects.toThrow();
    });
  });

  describe("setAttendance", () => {
    it("marca presenca e falta corretamente", async () => {
      const { member1, member2, session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);
      const b1 = await mockEvoClient.book(session.evoConfigurationId, date, 1, member1.evoMemberId);
      const b2 = await mockEvoClient.book(session.evoConfigurationId, date, 2, member2.evoMemberId);

      await mockEvoClient.setAttendance(b1.idBooking, 0);
      await mockEvoClient.setAttendance(b2.idBooking, 1);

      const sessions1 = await mockEvoClient.getMemberSessions(member1.evoMemberId);
      const sessions2 = await mockEvoClient.getMemberSessions(member2.evoMemberId);
      expect(sessions1[0].status).toBe("PRESENTE");
      expect(sessions2[0].status).toBe("FALTA");
    });
  });

  describe("fitcoins", () => {
    it("soma e deduz corretamente, com historico", async () => {
      const { member1 } = await createBasicFixtures();
      await mockEvoClient.addFitcoins(member1.evoMemberId, 10);
      const afterAdd = await mockEvoClient.addFitcoins(member1.evoMemberId, 10);
      expect(afterAdd.balance).toBe(20);

      const afterSpend = await mockEvoClient.addFitcoins(member1.evoMemberId, -15);
      expect(afterSpend.balance).toBe(5);

      const current = await mockEvoClient.getFitcoins(member1.evoMemberId);
      expect(current.balance).toBe(5);
    });
  });

  describe("verifyVoucher", () => {
    it("retorna o cupom quando valido", async () => {
      const unit = await createTestUnit();
      // Código aleatório (não um literal fixo como "VALIDO10"): a coluna
      // `code` não é única globalmente (só por unidade) e `verifyVoucher`
      // busca por código sem filtrar unidade — um literal fixo colide com
      // o mesmo código criado por execuções passadas deste teste no mesmo
      // banco de teste compartilhado, e o `findFirst` pode pegar aquela
      // linha antiga (e já expirada) em vez da que este teste acabou de
      // criar. Resolvido com código único, igual ao padrão de `uniqueSuffix`.
      const codigo = `VALIDO${uniqueSuffix()}`;
      await prisma.coupon.create({
        data: {
          unitId: unit.id,
          code: codigo,
          type: "PERCENTUAL",
          value: 10,
          validUntil: new Date(Date.now() + 86_400_000),
          maxUses: 5,
        },
      });
      const voucher = await mockEvoClient.verifyVoucher(codigo.toLowerCase());
      expect(voucher?.code).toBe(codigo);
      expect(voucher?.value).toBe(10);
    });

    it("retorna null quando expirado", async () => {
      const unit = await createTestUnit();
      const codigo = `EXPIRADO${uniqueSuffix()}`;
      await prisma.coupon.create({
        data: {
          unitId: unit.id,
          code: codigo,
          type: "PERCENTUAL",
          value: 10,
          validUntil: new Date(Date.now() - 86_400_000),
          maxUses: 5,
        },
      });
      const voucher = await mockEvoClient.verifyVoucher(codigo);
      expect(voucher).toBeNull();
    });
  });

  describe("getSchedule", () => {
    it("filtra pela data certa", async () => {
      const { session } = await createBasicFixtures();
      const date = toSpDateString(session.startsAt);
      const slots = await mockEvoClient.getSchedule({ date });
      expect(slots.some((s) => s.idConfiguration === session.evoConfigurationId)).toBe(true);
    });
  });
});
