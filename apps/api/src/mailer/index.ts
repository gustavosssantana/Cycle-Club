import { env } from "../env.js";
import type { Mailer } from "./mailer.js";
import { devMailer } from "./dev-mailer.js";
import { resendMailer } from "./resend-mailer.js";

let instance: Mailer | undefined;

export function getMailer(): Mailer {
  if (!instance) {
    instance = env.MAIL_MODE === "resend" ? resendMailer : devMailer;
  }
  return instance;
}

export type { Mailer, SendEmailParams } from "./mailer.js";
export { renderTemplate } from "./render-template.js";
