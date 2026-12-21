import { prisma } from "../lib/prisma.js";
import { env } from "../env.js";
import type { Mailer, SendEmailParams } from "./mailer.js";

/** Mailer de desenvolvimento: grava o e-mail no banco em vez de enviar. */
export class DevMailer implements Mailer {
  async send(params: SendEmailParams): Promise<void> {
    await prisma.emailMessage.create({
      data: {
        toEmail: params.to.email,
        toName: params.to.name,
        fromEmail: env.MAIL_FROM,
        subject: params.subject,
        bodyHtml: params.bodyHtml,
        template: params.template,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
      },
    });
  }
}

export const devMailer = new DevMailer();
