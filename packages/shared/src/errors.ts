/**
 * Formato padronizado de erro de toda a API: { error: { code, message } }.
 * `code` e uma string estavel (para o front tratar programaticamente),
 * `message` e o texto em portugues mostrado ao usuario.
 */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export const ERROR_CODES = {
  NAO_AUTENTICADO: "NAO_AUTENTICADO",
  NAO_AUTORIZADO: "NAO_AUTORIZADO",
  NAO_ENCONTRADO: "NAO_ENCONTRADO",
  VALIDACAO: "VALIDACAO",
  CONFLITO: "CONFLITO",
  REGRA_NEGOCIO: "REGRA_NEGOCIO",
  CREDENCIAIS_INVALIDAS: "CREDENCIAIS_INVALIDAS",
  CODIGO_2FA_INVALIDO: "CODIGO_2FA_INVALIDO",
  LIMITE_EXCEDIDO: "LIMITE_EXCEDIDO",
  ERRO_INTERNO: "ERRO_INTERNO",
  // MELHORIAS.md Fase 7 item 3: o EVO recusou a chamada por falta de
  // permissão no token (ex.: "Cliente – Edição") — a gestão precisa pedir
  // ao suporte do EVO pra liberar, não é um erro de uso do sistema.
  EVO_PERMISSAO_FALTANDO: "EVO_PERMISSAO_FALTANDO",
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export class AppError extends Error {
  code: ErrorCode;
  statusCode: number;
  details?: unknown;

  constructor(code: ErrorCode, message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  toBody(): ApiErrorBody {
    return { error: { code: this.code, message: this.message, details: this.details } };
  }

  static naoAutenticado(message = "Voce precisa estar logado para fazer isso."): AppError {
    return new AppError(ERROR_CODES.NAO_AUTENTICADO, message, 401);
  }

  static naoAutorizado(message = "Voce nao tem permissao para fazer isso."): AppError {
    return new AppError(ERROR_CODES.NAO_AUTORIZADO, message, 403);
  }

  static naoEncontrado(message = "Registro nao encontrado."): AppError {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, message, 404);
  }

  static credenciaisInvalidas(message = "E-mail ou senha incorretos."): AppError {
    return new AppError(ERROR_CODES.CREDENCIAIS_INVALIDAS, message, 401);
  }

  static validacao(message: string, details?: unknown): AppError {
    return new AppError(ERROR_CODES.VALIDACAO, message, 422, details);
  }

  static conflito(message: string): AppError {
    return new AppError(ERROR_CODES.CONFLITO, message, 409);
  }

  static regraNegocio(message: string): AppError {
    return new AppError(ERROR_CODES.REGRA_NEGOCIO, message, 400);
  }

  static limiteExcedido(message: string): AppError {
    return new AppError(ERROR_CODES.LIMITE_EXCEDIDO, message, 429);
  }

  static evoPermissaoFaltando(message: string): AppError {
    return new AppError(ERROR_CODES.EVO_PERMISSAO_FALTANDO, message, 502);
  }
}
