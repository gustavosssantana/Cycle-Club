"use client";

import { useRef, useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";

interface FasesPreco {
  inauguracaoEm: string;
  precoRegularDesdeEm: string;
  founderLimiteIlimitados: number;
  founderVendidos: number;
}

interface Foto {
  id: string;
  url: string;
  caption: string | null;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export default function PreVendaGestaoPage() {
  const fases = useApiData(() => api.get<FasesPreco>("/gestao/pre-venda/fases"));
  const fotos = useApiData(() => api.get<{ fotos: Foto[] }>("/gestao/pre-venda/fotos"));
  const toast = useToast();
  const { confirm, dialog } = useConfirm();

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Fases de preço e pré-venda"
        description="Datas das fases, vagas de fundador e fotos do projeto para a página pública (PLANOS.md)."
      />
      {dialog}

      {fases.loading && <Skeleton className="h-64 w-full" />}
      {fases.error && <ErrorState message={fases.error} onRetry={fases.reload} />}
      {fases.data && <FormFases dados={fases.data} onSalvo={fases.reload} />}

      <Card className="mt-6">
        <h2 className="mb-1 text-lg font-bold text-texto">Vagas de fundador</h2>
        <p className="mb-4 text-sm text-texto-suave">
          A venda pelo site conta sozinha. Use o botão abaixo para lançar uma venda de balcão (direto no EVO) que você
          conferiu na sincronização noturna — o EVO não informa qual produto foi vendido, por isso é manual.
        </p>
        {fases.data && (
          <p className="mb-4 text-2xl font-bold text-texto">
            {fases.data.founderVendidos} / {fases.data.founderLimiteIlimitados}
            <span className="ml-2 text-sm font-normal text-texto-suave">vagas usadas</span>
          </p>
        )}
        <Button
          variant="secondary"
          onClick={() =>
            confirm({
              title: "Registrar venda de balcão?",
              description: "Isso soma 1 vaga de fundador ao contador público da pré-venda.",
              successMessage: "Venda de balcão registrada.",
              async onConfirm() {
                await api.post("/gestao/pre-venda/fundador/balcao", {});
                fases.reload();
              },
            })
          }
        >
          + Registrar venda de balcão
        </Button>
      </Card>

      <Card className="mt-6">
        <h2 className="mb-1 text-lg font-bold text-texto">Fotos do projeto</h2>
        <p className="mb-4 text-sm text-texto-suave">
          Aparecem na galeria da página pública de pré-venda. Prefira imagens WebP (mais leves). Até 8MB.
        </p>
        {fotos.loading && <Skeleton className="h-32 w-full" />}
        {fotos.error && <ErrorState message={fotos.error} onRetry={fotos.reload} />}
        {fotos.data && fotos.data.fotos.length === 0 && <EmptyState title="Nenhuma foto enviada ainda." />}
        {fotos.data && fotos.data.fotos.length > 0 && (
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {fotos.data.fotos.map((f) => (
              <div key={f.id} className="group relative overflow-hidden rounded-control border border-borda">
                {/* eslint-disable-next-line @next/next/no-img-element -- vem do próprio servidor (upload), next/image exigiria allowlist de outro domínio só pra isso */}
                <img src={`${API_BASE_URL}${f.url}`} alt={f.caption ?? "Foto do projeto"} loading="lazy" className="h-28 w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    confirm({
                      title: "Remover esta foto?",
                      danger: true,
                      successMessage: "Foto removida.",
                      async onConfirm() {
                        await api.delete(`/gestao/pre-venda/fotos/${f.id}`);
                        fotos.reload();
                      },
                    })
                  }
                  className="absolute right-1 top-1 rounded-control bg-base/80 px-2 py-1 text-xs text-texto opacity-0 transition group-hover:opacity-100"
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        )}
        <UploadFoto onEnviado={() => fotos.reload()} toast={toast} />
      </Card>
    </div>
  );
}

function FormFases({ dados, onSalvo }: { dados: FasesPreco; onSalvo: () => void }) {
  const [inauguracaoEm, setInauguracaoEm] = useState(dados.inauguracaoEm);
  const [precoRegularDesdeEm, setPrecoRegularDesdeEm] = useState(dados.precoRegularDesdeEm);
  const [founderLimiteIlimitados, setFounderLimiteIlimitados] = useState(dados.founderLimiteIlimitados);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.put("/gestao/pre-venda/fases", { inauguracaoEm, precoRegularDesdeEm, founderLimiteIlimitados });
      toast.show("Fases de preço atualizadas.", "sucesso");
      onSalvo();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-1 text-lg font-bold text-texto">Datas das fases</h2>
      <p className="mb-4 text-sm text-texto-suave">
        Até a data de inauguração: pré-venda (agenda fechada, &ldquo;{formatDateBr(dados.inauguracaoEm)}&rdquo;). Da
        inauguração até o preço regular: inauguração. Depois: preço regular.
      </p>
      <form onSubmit={salvar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Inauguração (fim da pré-venda)">
          <Input type="date" value={inauguracaoEm} onChange={(e) => setInauguracaoEm(e.target.value)} required />
        </Field>
        <Field label="Início do preço regular">
          <Input type="date" value={precoRegularDesdeEm} onChange={(e) => setPrecoRegularDesdeEm(e.target.value)} required />
        </Field>
        <Field label="Limite de fundadores">
          <Input
            type="number"
            min={1}
            value={founderLimiteIlimitados}
            onChange={(e) => setFounderLimiteIlimitados(Number(e.target.value))}
            required
          />
        </Field>
        <Button type="submit" loading={loading}>
          Salvar
        </Button>
      </form>
    </Card>
  );
}

function UploadFoto({ onEnviado, toast }: { onEnviado: () => void; toast: ReturnType<typeof useToast> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setEnviando(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api.upload("/gestao/pre-venda/fotos", formData);
      toast.show("Foto enviada.", "sucesso");
      onEnviado();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível enviar a foto.", "erro");
    } finally {
      setEnviando(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept="image/webp,image/jpeg,image/png" onChange={handleFile} className="hidden" id="upload-foto-projeto" />
      <Button variant="secondary" loading={enviando} onClick={() => inputRef.current?.click()}>
        Enviar foto
      </Button>
    </div>
  );
}
