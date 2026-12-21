import bcrypt from "bcryptjs";

// SEGURANCA.md item A1: custo adequado para bcrypt (OWASP recomenda >=10;
// 12 dá uma margem melhor contra hardware mais rápido, sem pesar
// perceptivelmente num login interativo).
const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
