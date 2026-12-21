/**
 * SEGURANCA.md item A12 / MELHORIAS.md Fase 7 item 2 (LGPD): "texto simples
 * de política de privacidade e aceite no cadastro (rascunho marcado como
 * 'revisar com advogado')".
 *
 * ATENÇÃO: isto é um RASCUNHO escrito pra deixar o cadastro funcional e dar
 * uma base honesta ao aluno sobre o que é feito com os dados dele — NÃO é
 * um texto jurídico validado. Os pontos marcados com [REVISAR] precisam de
 * uma decisão da gestão (prazos, contato) e/ou validação de um advogado
 * antes deste texto valer como política de privacidade de verdade.
 */
export const POLITICA_PRIVACIDADE_RASCUNHO = `
Política de privacidade (RASCUNHO — ainda não revisado por advogado)

1. Quem é o responsável pelos seus dados (controlador)

A Cycle Club [REVISAR: razão social e CNPJ do estúdio] é quem decide como e por que seus dados são usados nesta plataforma.

2. Quais dados coletamos e para quê

- Nome, e-mail, telefone, CPF e data de nascimento: para criar e confirmar sua conta, e emitir nota/recibo quando necessário.
- Histórico de aulas, reservas, presenças e avaliações: para controlar vagas, créditos, seu histórico de uso e suas conquistas no estúdio.
- Dados de pagamento (ex.: comprovante de Pix): para confirmar suas compras. Nunca guardamos número de cartão — isso fica só com o gateway de pagamento.
- Código de indicação e quem você indicou: para o programa de indicação (cupom de desconto).

3. Por que podemos usar seus dados (base legal)

- Execução do contrato: pra prestar o serviço que você contratou (reservar aula, controlar crédito, etc.).
- Cumprimento de obrigação legal: emissão de nota fiscal e guarda de registro financeiro pelo prazo que a lei exige.
- Seu consentimento: ao aceitar esta política no cadastro, e em qualquer comunicação opcional (ex.: e-mail promocional, que você pode recusar).
- Legítimo interesse do estúdio: prevenção de fraude e segurança da conta (ex.: registro de login, bloqueio após tentativas erradas).

4. Com quem compartilhamos seus dados

Não vendemos seus dados. Compartilhamos só com quem ajuda a operar o estúdio, como prestadores de serviço (a LGPD chama isso de "operadores"):

- EVO (sistema de gestão de academias): cadastro, reservas e informações de pagamento sincronizadas com o sistema usado pela recepção/operação do estúdio.
- Gateway de pagamento (Pix/cartão, quando configurado): processa o pagamento — não repassamos número de cartão, só o necessário para confirmar a cobrança.
- Resend (envio de e-mail transacional): manda os e-mails do sistema (código de confirmação, lembrete de aula, recibo) em nome do estúdio.

5. Por quanto tempo guardamos seus dados

- Dados da conta: enquanto sua conta estiver ativa.
- Registros financeiros (vendas, recibos): pelo prazo que a legislação fiscal/contábil exigir [REVISAR: confirmar o prazo exato com o contador/advogado — geralmente 5 anos no Brasil].
- Após um pedido de exclusão de conta aprovado: apagamos o que não precisa ficar, e mantemos só o mínimo exigido por lei (ex.: registro financeiro) pelo prazo acima.

6. Seus direitos como titular dos dados

Você pode, a qualquer momento:
- Confirmar se tratamos seus dados, e pedir acesso a eles.
- Corrigir dados incompletos, incorretos ou desatualizados.
- Pedir a anonimização, bloqueio ou eliminação de dados desnecessários.
- Pedir a portabilidade dos seus dados (levar pra outro serviço).
- Saber com quem compartilhamos seus dados.
- Revogar seu consentimento (ex.: parar de receber e-mail promocional) a qualquer momento.
- Pedir a exclusão da sua conta.

Para exercer esses direitos, use a área "Meus dados" do seu perfil (baixar seus dados, pedir exclusão) ou fale com a gestão do estúdio [REVISAR: incluir e-mail/telefone de contato do encarregado (DPO) ou da gestão].

7. Mudanças nesta política

Se este texto mudar de forma relevante, vamos avisar os alunos (ex.: por e-mail ou aviso no site) antes da mudança valer.

---
RASCUNHO — este texto ainda não foi revisado por um advogado. Os pontos marcados [REVISAR] precisam de uma decisão da gestão antes de publicar a versão final.
`.trim();
