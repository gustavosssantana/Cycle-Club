"use client";

import { useEffect, useState } from "react";
import { Mail, Settings2, Wifi, Zap } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Textarea } from "../../../components/ui/Input";
import { Alert, Spinner, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { Switch } from "../../../components/ui/Switch";
import { Modal } from "../../../components/ui/Modal";
import { useToast } from "../../../components/ui/Toast";

interface Configuracoes {
  cancellationHours: number;
  pointsPerClass: number;
  missingStudentDays: number;
  reminderHours: number;
  automacoesAtivas: Record<string, boolean>;
  evoAtividadeFiltro: string | null;
  evoContratosPermitidos: string[];
  sincronizarPresencaComEvo: boolean;
  estimativaChamadasPresencaPorMes: number;
}

interface TemplateEmail {
  id: string;
  template: string;
  subject: string;
  bodyHtml: string;
}

// Lista de espera (convocação de vaga), confirmação/cancelamento de reserva,
// código de 2FA e marcos/conquistas NÃO aparecem aqui de propósito — sempre
// disparam pelo nosso sistema, sem liga/desliga (EVO-CLIENTE.md, item 7):
// são parte do fluxo de reserva, não e-mails de marketing concorrendo com o
// CRM do EVO.
const AUTOMACOES = [
  { chave: "LEMBRETE_AULA", label: "Lembrete da aula" },
  { chave: "CARRINHO_ABANDONADO", label: "Carrinho abandonado" },
  { chave: "CREDITOS_VENCENDO", label: "Créditos acabando/vencendo" },
  { chave: "REATIVACAO_SUMIDOS", label: "Reativação de alunos sumidos" },
  { chave: "SEQUENCIA_POS_EXPERIMENTAL", label: "Sequência pós-experimental" },
  { chave: "ANIVERSARIO", label: "Aniversário" },
  { chave: "RELATORIO_MENSAL", label: "Relatório mensal" },
  { chave: "SINCRONIZACAO_EVO", label: "Sincronização com o EVO" },
];

export default function ConfiguracoesPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Configuracoes>("/gestao/configuracoes"));
  const templatesQuery = useApiData(() => api.get<{ templates: TemplateEmail[] }>("/gestao/configuracoes/emails"));
  const toast = useToast();

  const [form, setForm] = useState<Configuracoes | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [templateEditando, setTemplateEditando] = useState<TemplateEmail | null>(null);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSalvando(true);
    try {
      await api.put("/gestao/configuracoes", {
        prazoCancelamentoHoras: form.cancellationHours,
        pontosPorAula: form.pointsPerClass,
        diasAlunoSumido: form.missingStudentDays,
        lembreteAulaHoras: form.reminderHours,
        automacoesAtivas: form.automacoesAtivas,
        evoAtividadeFiltro: form.evoAtividadeFiltro || null,
        evoContratosPermitidos: form.evoContratosPermitidos,
        sincronizarPresencaComEvo: form.sincronizarPresencaComEvo,
      });
      toast.show("Configurações salvas.", "sucesso");
      reload();
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível salvar.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!form) return null;

  return (
    <div>
      <PageHeader eyebrow="Configurações" title="Configurações" description="Regras e automações do seu estúdio." />

      <form onSubmit={salvar}>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="flex flex-col gap-3">
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-texto">
              <Settings2 className="h-5 w-5 text-destaque" aria-hidden /> Regras da operação
            </h2>
            <Field label="Prazo de cancelamento (horas antes da aula)">
              <Input
                type="number"
                min={0}
                value={form.cancellationHours}
                onChange={(e) => setForm({ ...form, cancellationHours: Number(e.target.value) })}
              />
            </Field>
            <Field label="Pontos por aula com presença">
              <Input type="number" min={0} value={form.pointsPerClass} onChange={(e) => setForm({ ...form, pointsPerClass: Number(e.target.value) })} />
            </Field>
            <Field label="Dias sem aula para considerar aluno sumido">
              <Input
                type="number"
                min={1}
                value={form.missingStudentDays}
                onChange={(e) => setForm({ ...form, missingStudentDays: Number(e.target.value) })}
              />
            </Field>
            <Field label="Lembrete de aula (horas antes)">
              <Input type="number" min={0} value={form.reminderHours} onChange={(e) => setForm({ ...form, reminderHours: Number(e.target.value) })} />
            </Field>
          </Card>

          <Card>
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-texto">
              <Zap className="h-5 w-5 text-destaque" aria-hidden /> Automação de e-mails
            </h2>
            <p className="mb-2 text-xs text-texto-suave">
              Código de login, cancelamento de reserva, lista de espera, confirmação de compra e
              marcos sempre são enviados pelo nosso sistema — não aparecem aqui porque não têm
              liga/desliga.
            </p>
            <div className="mt-2 flex flex-col">
              <div className="border-b border-borda py-3">
                <Switch
                  label="Confirmação de reserva por e-mail"
                  checked={form.automacoesAtivas.CONFIRMACAO_RESERVA_EMAIL === true}
                  onChange={(checked) =>
                    setForm({ ...form, automacoesAtivas: { ...form.automacoesAtivas, CONFIRMACAO_RESERVA_EMAIL: checked } })
                  }
                />
                <p className="mt-1 text-xs text-texto-suave">
                  Desligado por padrão (OPCAO-B.md) — com muitos alunos, esse e-mail sozinho
                  estouraria a cota gratuita do Resend. A confirmação já aparece na tela, com o
                  botão &ldquo;Adicionar ao calendário&rdquo;.
                </p>
              </div>
              {AUTOMACOES.map((a) => (
                <div key={a.chave} className="border-b border-borda py-3 last:border-0 last:pb-0">
                  <Switch
                    label={a.label}
                    checked={form.automacoesAtivas[a.chave] !== false}
                    onChange={(checked) => setForm({ ...form, automacoesAtivas: { ...form.automacoesAtivas, [a.chave]: checked } })}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card className="flex flex-col gap-3 lg:col-span-2">
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-texto">
              <Wifi className="h-5 w-5 text-destaque" aria-hidden /> Integração com o EVO
            </h2>
            <Field
              label="Nome da atividade no EVO"
              hint='O EVO é da academia inteira — só a atividade com esse nome aparece no site (ex.: "Overall Cycle Club"). Deixe em branco para não filtrar.'
            >
              <Input
                value={form.evoAtividadeFiltro ?? ""}
                onChange={(e) => setForm({ ...form, evoAtividadeFiltro: e.target.value })}
                placeholder="Overall Cycle Club"
              />
            </Field>
            <Field
              label="Contratos do EVO no catálogo da loja"
              hint="Um nome de contrato por linha. Só esses contratos aparecem na loja do aluno; os demais contratos do EVO (de outras modalidades da academia) ficam de fora."
            >
              <Textarea
                value={form.evoContratosPermitidos.join("\n")}
                onChange={(e) => setForm({ ...form, evoContratosPermitidos: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
                className="min-h-20"
                placeholder={"Cycle 1 Aula\n1 Crédito"}
              />
            </Field>
            <div className="border-t border-borda pt-3">
              <Switch
                label="Enviar presenças ao EVO"
                checked={form.sincronizarPresencaComEvo}
                onChange={(checked) => setForm({ ...form, sincronizarPresencaComEvo: checked })}
              />
              <p className="mt-2 text-xs text-texto-suave">
                A presença é sempre marcada aqui no nosso sistema. Ligar isso também envia pro EVO
                (presença + pontos) — baseado nas presenças dos últimos 30 dias, isso gastaria
                aproximadamente <strong className="text-texto">{form.estimativaChamadasPresencaPorMes} chamada(s)/mês</strong> ao EVO.
                Desligado por padrão.
              </p>
            </div>
          </Card>
        </div>

        <Button type="submit" loading={salvando} className="mt-5">
          Salvar alterações
        </Button>
      </form>

      <div className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
          <Mail className="h-5 w-5 text-destaque" aria-hidden /> Textos dos e-mails
        </h2>
        {templatesQuery.loading && <SkeletonList linhas={3} />}
        {templatesQuery.error && <ErrorState message={templatesQuery.error} onRetry={templatesQuery.reload} />}
        {!templatesQuery.loading && !templatesQuery.error && templatesQuery.data?.templates.length === 0 && (
          <EmptyState title="Nenhum modelo de e-mail cadastrado." />
        )}
        <div className="flex flex-col gap-3">
          {templatesQuery.data?.templates.map((t) => (
            <Card key={t.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-texto">{t.template}</p>
                <p className="text-xs text-texto-suave">{t.subject}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setTemplateEditando(t)}>
                Editar
              </Button>
            </Card>
          ))}
        </div>
      </div>

      <ModalEditarTemplate
        template={templateEditando}
        onClose={() => setTemplateEditando(null)}
        onSuccess={() => {
          setTemplateEditando(null);
          toast.show("Modelo de e-mail salvo.", "sucesso");
          templatesQuery.reload();
        }}
      />
    </div>
  );
}

function ModalEditarTemplate({
  template,
  onClose,
  onSuccess,
}: {
  template: TemplateEmail | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [bodyHtml, setBodyHtml] = useState(template?.bodyHtml ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSubject(template?.subject ?? "");
    setBodyHtml(template?.bodyHtml ?? "");
  }, [template]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!template) return;
    setErro(null);
    setLoading(true);
    try {
      await api.put(`/gestao/configuracoes/emails/${template.template}`, { subject, bodyHtml });
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={Boolean(template)} title={`Editar e-mail: ${template?.template ?? ""}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Assunto">
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
        </Field>
        <Field label="Corpo (HTML)" hint="Use {{nome}}, {{aula}} etc. conforme o e-mail.">
          <Textarea value={bodyHtml} onChange={(e) => setBodyHtml(e.target.value)} className="min-h-32" required />
        </Field>
        <Button type="submit" loading={loading}>
          Salvar
        </Button>
      </form>
    </Modal>
  );
}
