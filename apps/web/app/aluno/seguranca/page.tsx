"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldAlert, Trash2 } from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "../../../lib/api";
import { useSession } from "../../../lib/session-context";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";

/**
 * "Sair de todos os aparelhos" (EVO-CLIENTE.md, item 7) — revoga o
 * "lembrar este aparelho" e qualquer sessão ativa, em qualquer navegador,
 * não só neste. Útil se o aluno perdeu o celular ou acha que alguém mais
 * entrou na conta dele.
 */
export default function SegurancaPage() {
  const router = useRouter();
  const { reload } = useSession();
  const { confirm, dialog } = useConfirm();
  const toast = useToast();
  const [baixando, setBaixando] = useState(false);

  async function baixarMeusDados() {
    setBaixando(true);
    try {
      const dados = await api.get<unknown>("/aluno/meus-dados");
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
      triggerBlobDownload(blob, "meus-dados-cycle-club.json");
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível baixar seus dados.", "erro");
    } finally {
      setBaixando(false);
    }
  }

  function pedirExclusao() {
    confirm({
      title: "Pedir exclusão da sua conta?",
      description:
        "Sua conta não é apagada na hora: a gestão do estúdio avalia o pedido e pode precisar manter alguns registros financeiros por obrigação legal antes de concluir a exclusão do restante dos seus dados.",
      confirmLabel: "Pedir exclusão",
      danger: true,
      successMessage: "Pedido enviado. A gestão do estúdio vai avaliar e entrar em contato.",
      async onConfirm() {
        await api.post("/aluno/solicitar-exclusao", {});
      },
    });
  }

  function sairDeTodos() {
    confirm({
      title: "Sair de todos os aparelhos?",
      description:
        "Você vai precisar entrar de novo (com e-mail, senha e código) em todos os celulares e computadores, inclusive este.",
      confirmLabel: "Sair de todos",
      danger: true,
      async onConfirm() {
        await api.post("/auth/dispositivos/sair-de-todos");
        reload();
        router.replace("/aluno/login");
      },
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Segurança" description="Controle onde sua conta está conectada." />
      {dialog}

      <Card className="mb-5 flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-texto">
          <ShieldAlert className="h-5 w-5 text-destaque" aria-hidden /> Sair de todos os aparelhos
        </h2>
        <p className="text-sm text-texto-suave">
          Se você marcou &ldquo;lembrar este aparelho&rdquo; em algum celular ou computador e quer desfazer isso — ou
          se acha que alguém mais pode ter acesso à sua conta — saia de todos os aparelhos de uma vez. Na próxima vez,
          o login vai pedir e-mail, senha e o código de verificação de novo, em todo lugar.
        </p>
        <Button variant="danger" className="self-start" onClick={sairDeTodos}>
          Sair de todos os aparelhos
        </Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-texto">
          <Download className="h-5 w-5 text-destaque" aria-hidden /> Meus dados
        </h2>
        <p className="text-sm text-texto-suave">
          Baixe uma cópia de tudo que guardamos sobre você (perfil, reservas, compras e avaliações), ou peça a
          exclusão da sua conta — nesse caso, a gestão do estúdio avalia o pedido antes de concluir.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={baixando} onClick={baixarMeusDados}>
            Baixar meus dados
          </Button>
          <Button variant="danger" onClick={pedirExclusao}>
            <Trash2 className="h-4 w-4" aria-hidden /> Pedir exclusão da conta
          </Button>
        </div>
      </Card>
    </div>
  );
}
