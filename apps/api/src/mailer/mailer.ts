import type { EmailTemplate } from "@cycle-club/shared";

export interface SendEmailParams {
  to: { email: string; name?: string };
  subject: string;
  bodyHtml: string;
  template: EmailTemplate;
  metadata?: Record<string, unknown>;
}

/**
 * Tudo que a plataforma precisa para mandar e-mail, numa unica interface.
 * Duas implementacoes:
 *  - `DevMailer`: grava no banco (`EmailMessage`), mostrado na tela
 *    "Caixa de e-mails (dev)" da gestao. E o que roda hoje (`MAIL_MODE=dev`).
 *  - `ResendMailer`: envio real via Resend, pronta mas desligada
 *    (`MAIL_MODE=resend`).
 *
 * Nao confundir com `EvoClient.resetPassword`/e-mails disparados pelo
 * proprio EVO (ver DECISIONS.md, Fase 3) — este Mailer e so para os
 * e-mails transacionais DA NOSSA plataforma.
 */
export interface Mailer {
  send(params: SendEmailParams): Promise<void>;
}
