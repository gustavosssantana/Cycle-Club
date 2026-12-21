import { randomInt } from "node:crypto";

export const TWO_FA_EXPIRATION_MINUTES = 10;
export const TWO_FA_MAX_ATTEMPTS = 5;

/** Codigo de 6 digitos, sempre com zero a esquerda se precisar. */
export function generateTwoFactorCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}
