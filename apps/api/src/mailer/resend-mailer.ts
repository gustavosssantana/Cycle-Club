import { env } from "../env.js";
import type { Mailer, SendEmailParams } from "./mailer.js";

/**
 * Envio real via Resend (https://resend.com). Pronta, mas so roda com
 * `MAIL_MODE=resend` e `RESEND_API_KEY` preenchida.
 */
export class ResendMailer implements Mailer {
  async send(params: SendEmailParams): Promise<void> {
    if (!env.RESEND_API_KEY) {
      throw new Error("MAIL_MODE=resend mas RESEND_API_KEY nao esta preenchida no .env.");
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: params.to.name ? `${params.to.name} <${params.to.email}>` : params.to.email,
        subject: params.subject,
        html: params.bodyHtml,
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Falha ao enviar e-mail via Resend: ${response.status} ${response.statusText}. ${text}`);
    }
  }
}

export const resendMailer = new ResendMailer();
