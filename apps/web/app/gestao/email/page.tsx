"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../../components/ui/Input";
import { Alert, EmptyState, ErrorState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";
import { useToast } from "../../../components/ui/Toast";

type TipoDestinatario = "TODOS" | "PLANO" | "MODALIDADE" | "SUMIDOS" | "ANIVERSARIANTES_MES";

interface Preview {
  total: number;
  amostra: Array<{ nome: string; email: string }>;
}

interface HistoricoEmail {
  id: string;
  toEmail: string;
  subject: string;
  sentAt: string;
}

export default function DisparoEmailPage() {
  const {
    data: historico,
    loading: carregandoHistorico,
    error: erroHistorico,
    reload: recarregarHistorico,
  } = useApiData(() => api.get<{ historico: HistoricoEmail[] }>("/gestao/disparo-email/historico"));
  const toast = useToast();

  const [assunto, setAssunto] = useState("");
  const [corpo, setCorpo] = useState("");
  const [tipo, setTipo] = useState<TipoDestinatario>("TODOS");
  const [planoId, setPlanoId] = useState("");
  const [modalidade, setModalidade] = useState("BIKE");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingEnvio, setLoadingEnvio] = useState(false);

  function destinatarios() {
    if (tipo === "PLANO") return { tipo, planoId };
    if (tipo === "MODALIDADE") return { tipo, modalidade };
    return { tipo };
  }

  async function verPreview() {
    setErro(null);
    setLoadingPreview(true);
    try {
      const resultado = await api.post<Preview>("/gestao/disparo-email/preview", { destinatarios: destinatarios() });
      setPreview(resultado);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível pré-visualizar.");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoadingEnvio(true);
    try {
      const resultado = await api.post<{ enviados: number }>("/gestao/disparo-email", { assunto, corpo, destinatarios: destinatarios() });
      toast.show(`E-mail enviado para ${resultado.enviados} aluno(s).`, "sucesso");
      setAssunto("");
      setCorpo("");
      setPreview(null);
      recarregarHistorico();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar.");
    } finally {
      setLoadingEnvio(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Comunicação" title="Disparo de e-mails" description="Escreva, revise e acompanhe as campanhas." />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-texto">Novo e-mail</h2>
          <form onSubmit={enviar} className="flex flex-col gap-3">
            {erro && <Alert tone="perigo">{erro}</Alert>}
            <Field label="Grupo de destinatários">
              <Select value={tipo} onChange={(e) => setTipo(e.target.value as TipoDestinatario)}>
                <option value="TODOS">Todos os alunos ativos</option>
                <option value="PLANO">Quem tem um plano específico</option>
                <option value="MODALIDADE">Quem já fez aula de uma modalidade</option>
                <option value="SUMIDOS">Alunos sumidos</option>
                <option value="ANIVERSARIANTES_MES">Aniversariantes do mês</option>
              </Select>
            </Field>
            {tipo === "PLANO" && (
              <Field label="ID do plano/produto">
                <Input value={planoId} onChange={(e) => setPlanoId(e.target.value)} required />
              </Field>
            )}
            {tipo === "MODALIDADE" && (
              <Field label="Modalidade">
                <Select value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
                  <option value="BIKE">Bike indoor</option>
                  <option value="HIIT">HIIT</option>
                  <option value="BOOTCAMP">Bootcamp</option>
                  <option value="GYM">Gym</option>
                </Select>
              </Field>
            )}
            <Field label="Assunto">
              <Input value={assunto} onChange={(e) => setAssunto(e.target.value)} required />
            </Field>
            <Field label="Corpo do e-mail" hint="Conteúdo em HTML.">
              <Textarea value={corpo} onChange={(e) => setCorpo(e.target.value)} className="min-h-32" required />
            </Field>

            <div className="flex gap-2">
              <Button type="button" variant="secondary" loading={loadingPreview} onClick={verPreview}>
                Ver destinatários
              </Button>
              <Button type="submit" loading={loadingEnvio}>
                <Mail className="h-4 w-4" aria-hidden /> Enviar e-mail
              </Button>
            </div>

            {preview && (
              <Alert tone="neutral">
                {preview.total} destinatário(s). Amostra: {preview.amostra.map((p) => p.nome).join(", ") || "—"}
              </Alert>
            )}
          </form>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-texto">Pré-visualização</h2>
          <div className="rounded-control bg-[#faf8ff] p-7 text-[#1e0048]">
            <h3 className="text-lg font-bold">{assunto || "Assunto do e-mail"}</h3>
            <div className="my-4 border-t border-[#1e0048]/15" />
            <p className="whitespace-pre-wrap text-sm text-[#51455f]">{corpo || "O conteúdo do e-mail aparece aqui."}</p>
            <p className="mt-6 font-bold">Cycle Club Overall</p>
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-lg font-bold text-texto">Histórico de envios</h2>
        {carregandoHistorico && <SkeletonTable linhas={4} colunas={3} />}
        {erroHistorico && <ErrorState message={erroHistorico} onRetry={recarregarHistorico} />}
        {!carregandoHistorico && !erroHistorico && (!historico || historico.historico.length === 0) && (
          <EmptyState title="Nenhum e-mail disparado ainda." />
        )}
        {!carregandoHistorico && !erroHistorico && historico && historico.historico.length > 0 && (
          <DataTable columns={["Assunto", "Destinatário", "Enviado em"]}>
            {historico.historico.slice(0, 30).map((h) => (
              <DataRow key={h.id}>
                <DataCell strong>{h.subject}</DataCell>
                <DataCell>{h.toEmail}</DataCell>
                <DataCell>{formatDateTimeBr(h.sentAt)}</DataCell>
              </DataRow>
            ))}
          </DataTable>
        )}
      </div>
    </div>
  );
}
