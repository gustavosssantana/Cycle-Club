# SEGURANCA.md — Revisão final de bugs e segurança + modo demonstração

> Rodar **depois** do `OPCAO-B.md`. Anotar tudo em **`PROGRESS-SEGURANCA.md`** (crie). Esta rodada não cria
> funcionalidade nova (exceto o modo demonstração do item C). O objetivo é deixar o sistema **seguro e sem falhas**
> antes de ir pro ar, porque falhas de segurança e vazamento de dados de alunos geram **responsabilidade legal (LGPD)**.
> Pense como um atacante e como o QA mais exigente possível.

## Regras
- Não mexa no visual nem no design system.
- Não edite o `.env`; variável nova vai no `.env.example` com aviso.
- Nada de chamadas de escrita no EVO real.
- Cada achado entra numa tabela em `PROGRESS-SEGURANCA.md`: id, área, descrição, severidade (crítico/alto/médio/baixo),
  como reproduzir, correção, commit.
- Corrija na ordem crítico → alto → médio → baixo e depois faça uma **segunda passada completa**.

## A. Segurança (checklist mínimo, item por item, com teste automatizado sempre que possível)

1. **Autenticação**: hash de senha forte (bcrypt/argon2 com custo adequado), política de senha mínima, 2FA não pode ser
   pulado (inclusive trocando a ordem das chamadas na API), código 2FA com validade curta, uso único e limite de
   tentativas, "lembrar aparelho" com token assinado, httpOnly, Secure, SameSite e revogável.
2. **Sessões e cookies**: expiração, logout invalida no servidor, troca de senha derruba as outras sessões, cookies com
   flags corretas em produção.
3. **Autorização (IDOR)**: para **todos** os endpoints, tentar acessar/alterar dados de outro aluno trocando ids na URL e
   no corpo. Aluno nunca acessa rotas de professor/gestão; Financeiro nunca acessa o que é só Admin.
4. **Validação de entrada**: Zod em todas as rotas; teste payloads maliciosos (SQL/NoSQL injection, strings gigantes,
   tipos errados, números negativos em créditos/valores, datas absurdas).
5. **XSS**: qualquer texto digitado por usuário (nome, tema da aula, avaliação, textos de e-mail editáveis pela gestão)
   escapado no front **e** nos e-mails. Nada de `dangerouslySetInnerHTML` com dado do usuário.
6. **CSRF e CORS**: CORS restrito à origem do site (configurável), proteção CSRF nas rotas com cookie.
7. **Rate limit**: login, 2FA, esqueci a senha, cadastro, cupom, checkout e endpoints públicos.
8. **Cabeçalhos de segurança**: Content-Security-Policy, HSTS (em produção), X-Frame-Options/frame-ancestors,
   X-Content-Type-Options, Referrer-Policy, Permissions-Policy.
9. **Webhook do EVO** (`POST /webhooks/evo`): exigir segredo compartilhado (header ou token na URL, configurável),
   rejeitar sem ele, limitar tamanho, ser idempotente (o mesmo evento 2x não credita 2x).
10. **Pagamentos e créditos**: impossível ganhar crédito sem pagamento confirmado; impossível reservar com crédito
    vencido ou zerado; impossível usar o mesmo cupom além do limite; clique duplo e requisições simultâneas não
    duplicam compra, crédito nem reserva (transações + travas).
11. **Segredos**: nenhum segredo no código, no git (rode uma busca no histórico), nos logs ou nas respostas da API.
    Erros nunca mostram stack trace nem mensagem interna. A chave do EVO nunca aparece em log.
12. **LGPD**: dados pessoais só onde precisam; CPF mascarado nas telas que não precisam do número completo; exportações
    Excel só para quem tem permissão; log de auditoria de quem viu/exportou dados; rota para o aluno baixar seus dados e
    pedir exclusão (pode ser um pedido que cai na gestão); texto simples de política de privacidade e aceite no cadastro
    (rascunho marcado como "revisar com advogado").
13. **Dependências**: `pnpm audit`; atualize o que tiver vulnerabilidade alta/crítica sem quebrar nada. Atualize o
    Next.js para a última versão 14.x com correções de segurança se houver.
14. **Uploads** (se houver): tipo e tamanho validados, nome aleatório, nunca executável.
15. **Backup**: script de backup do banco + instrução de restauração no README (o servidor é da cliente).

## B. Bugs e fluxos (depois da Opção B)
- Refazer os fluxos ponta a ponta do `REVIEW.md` (etapas 2 a 4) com a arquitetura nova: cadastro → compra de créditos →
  reserva da bike → cancelamento dentro e fora do prazo de 3 h → lista de espera → presença → créditos vencidos →
  financeiro (site + balcão) → relatórios e Excel.
- Casos de borda: duas pessoas reservando a mesma bike ao mesmo tempo; EVO fora do ar (o site deve avisar sem quebrar e
  não perder a reserva/compra); trava diária do EVO atingida; virada do dia/mês; aluno sem créditos; aula lotada.
- Testar no tamanho de **tablet (820×1180 e 1180×820)** além de 390×844 e 1440×900.

## C. Modo demonstração (para o Gustavo apresentar à cliente no tablet)
- Comando **`pnpm demo`**: reseta o banco com dados de demonstração bonitos e realistas (nome Cycle Club, 18 bikes +
  bike do professor, grade de exemplo da semana, pacotes de exemplo "10 créditos / 90 dias", alunos com histórico,
  conquistas, financeiro do mês preenchido), `EVO_MODE=mock`, e sobe API + site **acessíveis na rede local**.
- Ao subir, imprimir no terminal o endereço para abrir no tablet (ex.: `http://192.168.0.10:3000`) e os 4 botões de
  entrada rápida funcionando. Explicar no README em linguagem simples: tablet e computador na mesma rede Wi-Fi (ou o
  tablet ligado no roteador/hotspot do notebook).
- Faixa discreta "Modo demonstração" no topo, para não confundir com o sistema real.
- Nunca ativar o modo demonstração com `NODE_ENV=production`.

## D. Relatório final no topo de `PROGRESS-SEGURANCA.md`
Em português simples: o que foi achado e corrigido por severidade, o que ficou pendente e por quê, o que depende da
cliente ou de advogado, e um roteiro de 10 minutos para o Gustavo testar a segurança básica sozinho.

Depois: `pnpm typecheck && pnpm lint && pnpm test`, build com os servidores de dev parados, commit, deixe `pnpm dev`
rodando e avise no terminal em uma frase.
