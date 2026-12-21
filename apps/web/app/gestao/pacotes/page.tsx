"use client";

import { useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Field, Input, Select } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";
import { Modal } from "../../../components/ui/Modal";
import { Switch } from "../../../components/ui/Switch";

interface Produto {
  id: string;
  type: string;
  name: string;
  description: string | null;
  priceCents: number;
  credits: number | null;
  durationDays: number | null;
  active: boolean;
  code: string | null;
  publicName: string | null;
  priceCentsPreVenda: number | null;
  priceCentsInauguracao: number | null;
  disponivelPreVenda: boolean;
  evoContratoIdPreVenda: string | null;
  evoContratoIdInauguracao: string | null;
  evoContratoIdRegular: string | null;
  creditRule: string | null;
  requiresOverallContract: boolean;
  maxUsosPorCpf: number | null;
}

const TIPO_LABEL: Record<string, string> = {
  PACOTE_CREDITO: "Pacote de crédito",
  PLANO_MENSAL: "Plano mensal",
};

const CREDIT_RULE_LABEL: Record<string, string> = {
  MENSAL_SEM_ACUMULO: "X aulas/mês, não acumula",
  UM_POR_DIA: "Ilimitado, 1 reserva/dia",
};

function formatPreco(cents: number | null) {
  if (cents == null) return "—";
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export default function PacotesPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ produtos: Produto[] }>("/gestao/produtos"));
  const { confirm, dialog } = useConfirm();
  const toast = useToast();
  const [editando, setEditando] = useState<Produto | null>(null);
  const [criando, setCriando] = useState(false);

  function alternar(produto: Produto) {
    confirm({
      title: produto.active ? `Desativar "${produto.name}"?` : `Ativar "${produto.name}"?`,
      description: produto.active ? "Ele deixa de aparecer na loja para novas compras." : undefined,
      danger: produto.active,
      successMessage: produto.active ? "Pacote/plano desativado." : "Pacote/plano ativado.",
      async onConfirm() {
        await api.put(`/gestao/produtos/${produto.id}`, { ativo: !produto.active });
        reload();
      },
    });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Pacotes e planos"
        description="Créditos, validade e preço por fase — nada fixo no código (PLANOS.md)."
        action={
          <LinkButton href="/gestao/pre-venda" variant="secondary">
            Fases de preço e pré-venda →
          </LinkButton>
        }
      />
      {dialog}

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="mb-4">
        <Button onClick={() => setCriando(true)}>Criar pacote/plano</Button>
      </div>

      {!loading && !error && data?.produtos.length === 0 ? (
        <EmptyState title="Nenhum pacote ou plano criado ainda." />
      ) : (
        data && (
          <DataTable columns={["Código", "Nome interno", "Nome de exibição", "Tipo", "Créditos", "Pré-venda", "Inauguração", "Regular", "Status", "Ação"]}>
            {data.produtos.map((p) => (
              <DataRow key={p.id}>
                <DataCell>{p.code ?? "—"}</DataCell>
                <DataCell strong>{p.name}</DataCell>
                <DataCell>{p.publicName ?? <span className="text-texto-suave">(usa o nome interno)</span>}</DataCell>
                <DataCell>{TIPO_LABEL[p.type] ?? p.type}</DataCell>
                <DataCell>
                  {p.credits == null ? "Ilimitado" : p.credits}
                  {p.creditRule && <span className="block text-xs text-texto-suave">{CREDIT_RULE_LABEL[p.creditRule]}</span>}
                </DataCell>
                <DataCell>{p.disponivelPreVenda ? formatPreco(p.priceCentsPreVenda ?? p.priceCents) : "Não vende"}</DataCell>
                <DataCell>{formatPreco(p.priceCentsInauguracao ?? p.priceCents)}</DataCell>
                <DataCell>{formatPreco(p.priceCents)}</DataCell>
                <DataCell>
                  <StatusBadge status={p.active ? "Ativo" : "Inativo"} />
                </DataCell>
                <DataCell>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditando(p)}>
                      Editar
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => alternar(p)}>
                      {p.active ? "Desativar" : "Ativar"}
                    </Button>
                  </div>
                </DataCell>
              </DataRow>
            ))}
          </DataTable>
        )
      )}

      <ModalProduto
        produto={editando}
        aberto={criando || editando !== null}
        onClose={() => {
          setCriando(false);
          setEditando(null);
        }}
        onSuccess={() => {
          toast.show(editando ? "Pacote/plano atualizado." : "Pacote/plano criado.", "sucesso");
          setCriando(false);
          setEditando(null);
          reload();
        }}
      />
    </div>
  );
}

function ModalProduto({
  produto,
  aberto,
  onClose,
  onSuccess,
}: {
  produto: Produto | null;
  aberto: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [tipo, setTipo] = useState<"PACOTE_CREDITO" | "PLANO_MENSAL">((produto?.type as "PACOTE_CREDITO" | "PLANO_MENSAL") ?? "PACOTE_CREDITO");
  const [codigo, setCodigo] = useState(produto?.code ?? "");
  const [nome, setNome] = useState(produto?.name ?? "");
  const [nomeExibicao, setNomeExibicao] = useState(produto?.publicName ?? "");
  const [descricao, setDescricao] = useState(produto?.description ?? "");
  const [precoReais, setPrecoReais] = useState(produto ? produto.priceCents / 100 : 59.9);
  const [precoReaisPreVenda, setPrecoReaisPreVenda] = useState(produto?.priceCentsPreVenda != null ? produto.priceCentsPreVenda / 100 : "");
  const [precoReaisInauguracao, setPrecoReaisInauguracao] = useState(
    produto?.priceCentsInauguracao != null ? produto.priceCentsInauguracao / 100 : "",
  );
  const [disponivelPreVenda, setDisponivelPreVenda] = useState(produto?.disponivelPreVenda ?? true);
  const [creditos, setCreditos] = useState(produto?.credits ?? 10);
  const [duracaoDias, setDuracaoDias] = useState(produto?.durationDays ?? 90);
  const [creditRule, setCreditRule] = useState(produto?.creditRule ?? "");
  const [requiresOverallContract, setRequiresOverallContract] = useState(produto?.requiresOverallContract ?? false);
  const [maxUsosPorCpf, setMaxUsosPorCpf] = useState(produto?.maxUsosPorCpf ?? "");
  const [evoContratoIdPreVenda, setEvoContratoIdPreVenda] = useState(produto?.evoContratoIdPreVenda ?? "");
  const [evoContratoIdInauguracao, setEvoContratoIdInauguracao] = useState(produto?.evoContratoIdInauguracao ?? "");
  const [evoContratoIdRegular, setEvoContratoIdRegular] = useState(produto?.evoContratoIdRegular ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const ehIlimitado = tipo === "PLANO_MENSAL" && creditRule !== "MENSAL_SEM_ACUMULO";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const corpo = {
        nome,
        descricao: descricao || null,
        precoReais,
        creditos: ehIlimitado ? null : creditos,
        duracaoDias,
        codigo: codigo || null,
        nomeExibicao: nomeExibicao || null,
        precoReaisPreVenda: precoReaisPreVenda === "" ? null : Number(precoReaisPreVenda),
        precoReaisInauguracao: precoReaisInauguracao === "" ? null : Number(precoReaisInauguracao),
        disponivelPreVenda,
        evoContratoIdPreVenda: evoContratoIdPreVenda || null,
        evoContratoIdInauguracao: evoContratoIdInauguracao || null,
        evoContratoIdRegular: evoContratoIdRegular || null,
        creditRule: creditRule || null,
        requiresOverallContract,
        maxUsosPorCpf: maxUsosPorCpf === "" ? null : Number(maxUsosPorCpf),
      };
      if (produto) {
        await api.put(`/gestao/produtos/${produto.id}`, corpo);
      } else {
        await api.post("/gestao/produtos", { tipo, ...corpo });
      }
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={aberto} title={produto ? `Editar "${produto.name}"` : "Criar pacote/plano"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        {!produto && (
          <Field label="Tipo">
            <Select value={tipo} onChange={(e) => setTipo(e.target.value as "PACOTE_CREDITO" | "PLANO_MENSAL")}>
              <option value="PACOTE_CREDITO">Pacote de crédito</option>
              <option value="PLANO_MENSAL">Plano mensal</option>
            </Select>
          </Field>
        )}
        <Field label="Código (ex.: CC ADDON 4)" hint="Como a Flávia cadastra o plano no EVO — deixe em branco se não tiver um.">
          <Input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="CC ADDON 4" />
        </Field>
        <Field label="Nome (interno — gestão e EVO)">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex.: CC Pacote 5" />
        </Field>
        <Field
          label="Nome de exibição (público)"
          hint={'Mostrado pro aluno e na pré-venda — nunca o código "CC ...". Vazio = usa o nome interno.'}
        >
          <Input value={nomeExibicao} onChange={(e) => setNomeExibicao(e.target.value)} placeholder="Ex.: Pacote 5 aulas" />
        </Field>
        <Field label="Descrição (opcional)">
          <Input value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </Field>

        {tipo === "PLANO_MENSAL" && (
          <Field label="Regra de crédito">
            <Select value={creditRule} onChange={(e) => setCreditRule(e.target.value)}>
              <option value="">Ilimitado (sem regra extra)</option>
              <option value="UM_POR_DIA">Ilimitado — no máximo 1 reserva por dia</option>
              <option value="MENSAL_SEM_ACUMULO">X aulas por mês — renova, não acumula</option>
            </Select>
          </Field>
        )}
        {!ehIlimitado && (
          <Field label={creditRule === "MENSAL_SEM_ACUMULO" ? "Aulas por mês" : "Quantidade de créditos"}>
            <Input type="number" min={1} value={creditos} onChange={(e) => setCreditos(Number(e.target.value))} required />
          </Field>
        )}
        <Field label="Validade (dias)" hint="A partir da compra — contrato anual: 365.">
          <Input type="number" min={1} value={duracaoDias} onChange={(e) => setDuracaoDias(Number(e.target.value))} required />
        </Field>

        <fieldset className="rounded-control border border-borda p-3">
          <legend className="px-1 text-xs font-bold uppercase tracking-wide text-texto-suave">3 fases de preço (PLANOS.md)</legend>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <Switch checked={disponivelPreVenda} onChange={setDisponivelPreVenda} label="Vende na pré-venda" />
            </div>
            {disponivelPreVenda && (
              <Field label="Preço na pré-venda (R$)" hint="Vazio = usa o preço regular.">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={precoReaisPreVenda}
                  onChange={(e) => setPrecoReaisPreVenda(e.target.value === "" ? "" : Number(e.target.value))}
                />
              </Field>
            )}
            <Field label="Preço na inauguração (R$)" hint="Vazio = usa o preço regular.">
              <Input
                type="number"
                min={0}
                step="0.01"
                value={precoReaisInauguracao}
                onChange={(e) => setPrecoReaisInauguracao(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </Field>
            <Field label="Preço regular (R$)" hint="A partir da data de preço regular.">
              <Input type="number" min={0} step="0.01" value={precoReais} onChange={(e) => setPrecoReais(Number(e.target.value))} required />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded-control border border-borda p-3">
          <legend className="px-1 text-xs font-bold uppercase tracking-wide text-texto-suave">ID do contrato no EVO por fase</legend>
          <div className="flex flex-col gap-3">
            <Field label="Pré-venda">
              <Input value={evoContratoIdPreVenda} onChange={(e) => setEvoContratoIdPreVenda(e.target.value)} />
            </Field>
            <Field label="Inauguração">
              <Input value={evoContratoIdInauguracao} onChange={(e) => setEvoContratoIdInauguracao(e.target.value)} />
            </Field>
            <Field label="Regular">
              <Input value={evoContratoIdRegular} onChange={(e) => setEvoContratoIdRegular(e.target.value)} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded-control border border-borda p-3">
          <legend className="px-1 text-xs font-bold uppercase tracking-wide text-texto-suave">Regras de compra</legend>
          <div className="flex flex-col gap-3">
            <Switch
              checked={requiresOverallContract}
              onChange={setRequiresOverallContract}
              label="Só para quem já é aluno Overall (checa contrato no EVO)"
            />
            <Field label="Limite de usos por CPF" hint="Ex.: 1 para a primeira experiência. Vazio = sem limite.">
              <Input
                type="number"
                min={1}
                value={maxUsosPorCpf}
                onChange={(e) => setMaxUsosPorCpf(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </Field>
          </div>
        </fieldset>

        <Button type="submit" loading={loading}>
          {produto ? "Salvar alterações" : "Criar"}
        </Button>
      </form>
    </Modal>
  );
}
