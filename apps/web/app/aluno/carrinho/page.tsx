"use client";

import { useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { Ticket, Trash2 } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatCents } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { useConfirm } from "../../../components/ui/ConfirmDialog";

interface Carrinho {
  cartId: string;
  itens: Array<{ cartItemId: string; produtoId: string; nome: string; quantidade: number; precoUnitarioCents: number }>;
  cupom: { codigo: string; tipo: string; valor: number } | null;
  subtotalCents: number;
  descontoCents: number;
  totalCents: number;
}

interface ResultadoCompra {
  saleId: string;
  status: string;
  totalCents: number;
  pix?: { qrCodeBase64: string; copyPaste: string; expiresAt: string };
}

export default function CarrinhoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Carrinho>("/aluno/carrinho"));
  const { confirm, dialog } = useConfirm();

  const [codigoCupom, setCodigoCupom] = useState("");
  const [codigoIndicacao, setCodigoIndicacao] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState<"PIX" | "CARTAO">("PIX");
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [finalizando, setFinalizando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCompra | null>(null);

  function removerItem(cartItemId: string) {
    confirm({
      title: "Remover item do carrinho?",
      confirmLabel: "Remover",
      danger: true,
      successMessage: "Item removido do carrinho.",
      async onConfirm() {
        await api.delete(`/aluno/carrinho/itens/${cartItemId}`);
        reload();
      },
    });
  }

  async function aplicarCupom() {
    setErro(null);
    try {
      await api.post("/aluno/carrinho/cupom", { codigo: codigoCupom });
      setCodigoCupom("");
      reload();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Cupom inválido.");
    }
  }

  async function removerCupom() {
    await api.delete("/aluno/carrinho/cupom");
    reload();
  }

  async function finalizar() {
    setErro(null);
    setMensagem(null);
    setFinalizando(true);
    try {
      const resposta = await api.post<ResultadoCompra>("/aluno/checkout", { metodoPagamento, codigoIndicacao: codigoIndicacao || undefined });
      setResultado(resposta);
      if (resposta.status === "PAGO") {
        setMensagem("Compra confirmada! Você vai receber um e-mail com os detalhes.");
      }
      reload();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível finalizar a compra.");
    } finally {
      setFinalizando(false);
    }
  }

  if (loading) return <SkeletonList linhas={3} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, seu plano" title="Checkout" description="Falta pouco para o seu próximo treino." />
      {dialog}
      {mensagem && (
        <div className="mb-4">
          <Alert tone="sucesso">{mensagem}</Alert>
        </div>
      )}
      {erro && (
        <div className="mb-4">
          <Alert tone="perigo">{erro}</Alert>
        </div>
      )}

      {data.itens.length === 0 ? (
        <EmptyState title="Seu carrinho está vazio" description="Visite a loja para adicionar pacotes, planos ou eventos." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <Card className="flex flex-col gap-5">
            <h2 className="text-lg font-bold text-texto">Pagamento</h2>
            <div className="flex gap-2" role="group" aria-label="Forma de pagamento">
              {(["PIX", "CARTAO"] as const).map((metodo) => (
                <button
                  key={metodo}
                  type="button"
                  onClick={() => setMetodoPagamento(metodo)}
                  aria-pressed={metodoPagamento === metodo}
                  className={clsx(
                    "min-h-control flex-1 rounded-control border text-sm font-bold",
                    metodoPagamento === metodo ? "border-destaque bg-destaque text-[#140007]" : "border-borda text-texto-suave hover:border-destaque/60",
                  )}
                >
                  {metodo === "PIX" ? "Pix" : "Cartão"}
                </button>
              ))}
            </div>

            {resultado?.status === "PENDENTE" && resultado.pix ? (
              <div className="text-center">
                <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-control bg-white p-2">
                  <Image
                    src={`data:image/png;base64,${resultado.pix.qrCodeBase64}`}
                    alt="QR Code Pix para pagamento"
                    width={160}
                    height={160}
                    unoptimized
                  />
                </div>
                <p className="mt-3 text-xs text-texto-suave">Escaneie o QR Code com o app do seu banco e conclua o pagamento.</p>
                <p className="mt-2 break-all rounded-control bg-base px-3 py-2 text-xs text-texto-suave">{resultado.pix.copyPaste}</p>
                <p className="mt-3 text-xs text-texto-suave">Assim que o pagamento for confirmado, seu plano/pacote é liberado automaticamente.</p>
              </div>
            ) : (
              <p className="text-sm text-texto-suave">
                {metodoPagamento === "PIX"
                  ? "O QR de pagamento é gerado ao finalizar a compra."
                  : "Aprovação na hora, sem precisar informar dados de cartão nesta demonstração."}
              </p>
            )}

            <Field label="Código de indicação (opcional)" hint="Se alguém te indicou, informe o código dessa pessoa aqui.">
              <Input value={codigoIndicacao} onChange={(e) => setCodigoIndicacao(e.target.value)} />
            </Field>
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-texto">Resumo da compra</h2>
            {data.itens.map((item) => (
              <div key={item.cartItemId} className="flex items-center justify-between gap-3 border-b border-borda pb-3 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-bold text-texto">{item.nome}</p>
                  <p className="text-xs text-texto-suave">
                    {item.quantidade}x {formatCents(item.precoUnitarioCents)}
                  </p>
                </div>
                <button
                  onClick={() => removerItem(item.cartItemId)}
                  aria-label={`Remover ${item.nome} do carrinho`}
                  className="flex min-h-touch min-w-touch items-center justify-center rounded-control text-texto-suave hover:text-perigo"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}

            <div className="flex gap-2 pt-2">
              <Input placeholder="Código do cupom" value={codigoCupom} onChange={(e) => setCodigoCupom(e.target.value)} />
              <Button variant="secondary" onClick={aplicarCupom} disabled={!codigoCupom}>
                <Ticket className="h-4 w-4" aria-hidden /> Aplicar
              </Button>
            </div>
            {data.cupom && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-sucesso">Cupom {data.cupom.codigo} aplicado</span>
                <button onClick={removerCupom} className="text-xs text-texto-suave underline underline-offset-2">
                  remover
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1.5 border-t border-borda pt-3 text-sm">
              <div className="flex justify-between text-texto-suave">
                <span>Subtotal</span>
                <span>{formatCents(data.subtotalCents)}</span>
              </div>
              {data.descontoCents > 0 && (
                <div className="flex justify-between text-sucesso">
                  <span>Desconto</span>
                  <span>-{formatCents(data.descontoCents)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between text-lg font-bold text-texto">
                <span>Total</span>
                <span>{formatCents(data.totalCents)}</span>
              </div>
            </div>

            <Button className="mt-1 w-full" loading={finalizando} onClick={finalizar}>
              Pagar {formatCents(data.totalCents)}
            </Button>
            <LinkButton href="/aluno/loja" variant="ghost" className="w-full">
              Continuar comprando
            </LinkButton>
          </Card>
        </div>
      )}
    </div>
  );
}
