import { describe, expect, it } from "vitest";
import { AppError, ERROR_CODES } from "./errors.js";

describe("AppError", () => {
  it("gera o corpo padronizado { error: { code, message } }", () => {
    const err = AppError.naoAutorizado("Sem permissao para isso.");
    expect(err.toBody()).toEqual({
      error: { code: ERROR_CODES.NAO_AUTORIZADO, message: "Sem permissao para isso.", details: undefined },
    });
    expect(err.statusCode).toBe(403);
  });

  it("validacao aceita detalhes extras (ex.: erros do Zod)", () => {
    const err = AppError.validacao("Dados invalidos.", { campo: "email" });
    expect(err.toBody().error.details).toEqual({ campo: "email" });
    expect(err.statusCode).toBe(422);
  });
});
