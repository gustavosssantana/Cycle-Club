import { prisma } from "../lib/prisma.js";
import type { EmailTemplate } from "@cycle-club/shared";

/**
 * Busca o texto editavel do e-mail (secao 6.3.15 do CLAUDE.md — a gestao
 * pode editar em Configuracoes) e troca os `{{placeholders}}` pelas
 * variaveis passadas. Se o template nao existir na unidade (nunca deveria
 * acontecer, ja que o seed cria todos), usa um texto minimo de fallback.
 */
export async function renderTemplate(
  unitId: string,
  template: EmailTemplate,
  vars: Record<string, string | number>,
): Promise<{ subject: string; bodyHtml: string }> {
  const row = await prisma.emailTemplateText.findUnique({ where: { unitId_template: { unitId, template } } });
  const subject = row?.subject ?? template;
  const bodyHtml = row?.bodyHtml ?? "<p>{{nome}}</p>";
  return { subject: interpolate(subject, vars), bodyHtml: interpolate(bodyHtml, vars) };
}

/**
 * SEGURANCA.md item A5: os valores interpolados (nome do aluno, nome do
 * convidado em "trazer amigo" etc.) vêm de quem usa o site, não de quem
 * escreveu o template — sem escapar, um nome como `<img src=x onerror=...>`
 * executava na tela de "Caixa de e-mails (dev)" da gestão (que usa
 * `dangerouslySetInnerHTML`) e, em produção com e-mail real, no HTML do
 * e-mail. O texto fixo do template (escrito pela gestão) não passa por
 * aqui — só os `{{placeholders}}` são trocados por valor escapado.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function interpolate(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => (key in vars ? escapeHtml(String(vars[key])) : match));
}
