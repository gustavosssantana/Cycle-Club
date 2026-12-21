import { AppError } from "@cycle-club/shared";

/**
 * Bloqueio de tentativas de login (seção 8 do CLAUDE.md: "rate limit e
 * bloqueio de tentativas de login funcionando"). Só o código 2FA tinha
 * limite de tentativas (TWO_FA_MAX_ATTEMPTS) — a etapa de senha, nas rotas
 * de login, não tinha nenhum, permitindo tentar senhas indefinidamente
 * contra o mesmo e-mail. Guarda em memória (não em banco), por e-mail
 * normalizado — segurança básica, sem a complexidade de IP/distribuído que
 * o item 1 do CLAUDE.md deixa fora desta rodada ("endurecimento avançado").
 */
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MINUTOS = 15;

interface Estado {
  tentativas: number;
  bloqueadoAte: number | null;
}

const estadoPorEmail = new Map<string, Estado>();

function normalizar(email: string): string {
  return email.toLowerCase().trim();
}

export function assertLoginNaoBloqueado(email: string): void {
  const estado = estadoPorEmail.get(normalizar(email));
  if (estado?.bloqueadoAte && estado.bloqueadoAte > Date.now()) {
    const minutosRestantes = Math.ceil((estado.bloqueadoAte - Date.now()) / 60_000);
    throw AppError.limiteExcedido(
      `Muitas tentativas de login. Tente novamente em ${minutosRestantes} minuto(s).`,
    );
  }
}

export function registrarTentativaDeLoginFalha(email: string): void {
  const chave = normalizar(email);
  const estado = estadoPorEmail.get(chave) ?? { tentativas: 0, bloqueadoAte: null };
  estado.tentativas += 1;
  if (estado.tentativas >= MAX_TENTATIVAS) {
    estado.bloqueadoAte = Date.now() + BLOQUEIO_MINUTOS * 60_000;
  }
  estadoPorEmail.set(chave, estado);
}

export function limparTentativasDeLogin(email: string): void {
  estadoPorEmail.delete(normalizar(email));
}
