"use client";

import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Avatar } from "../../../components/ui/Avatar";
import { Button } from "../../../components/ui/Button";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { Reveal } from "../../../components/ui/Reveal";

interface AjusteHorario {
  id: string;
  motivo: string;
  novoHorarioInicio: string | null;
  createdAt: string;
  session: { activity: { name: string } };
  requestedBy: { name: string };
}

interface Substituicao {
  id: string;
  motivo: string;
  createdAt: string;
  session: { activity: { name: string } };
  requestedBy: { name: string };
  substituteTeacher: { name: string };
}

interface PedidoExclusao {
  id: string;
  motivo: string | null;
  createdAt: string;
  member: { name: string; email: string };
}

export default function AprovacoesPage() {
  const ajustesQuery = useApiData(() => api.get<{ ajustes: AjusteHorario[] }>("/gestao/aprovacoes/ajustes-horario"));
  const substituicoesQuery = useApiData(() => api.get<{ substituicoes: Substituicao[] }>("/gestao/aprovacoes/substituicoes"));
  const exclusoesQuery = useApiData(() => api.get<{ pedidos: PedidoExclusao[] }>("/gestao/aprovacoes/exclusoes"));
  const { confirm, dialog } = useConfirm();

  function decidirAjuste(id: string, aprovado: boolean) {
    confirm({
      title: aprovado ? "Aprovar este ajuste de horário?" : "Recusar este ajuste de horário?",
      confirmLabel: aprovado ? "Aprovar" : "Recusar",
      danger: !aprovado,
      successMessage: aprovado ? "Ajuste aprovado." : "Ajuste rejeitado.",
      async onConfirm() {
        await api.post(`/gestao/aprovacoes/ajustes-horario/${id}`, { aprovado });
        ajustesQuery.reload();
      },
    });
  }

  function decidirSubstituicao(id: string, aprovado: boolean) {
    confirm({
      title: aprovado ? "Aprovar esta substituição?" : "Recusar esta substituição?",
      confirmLabel: aprovado ? "Aprovar" : "Recusar",
      danger: !aprovado,
      successMessage: aprovado ? "Substituição aprovada." : "Substituição rejeitada.",
      async onConfirm() {
        await api.post(`/gestao/aprovacoes/substituicoes/${id}`, { aprovado });
        substituicoesQuery.reload();
      },
    });
  }

  function decidirExclusao(id: string, aprovado: boolean) {
    confirm({
      title: aprovado ? "Concluir a exclusão dos dados deste aluno?" : "Rejeitar este pedido de exclusão?",
      description: aprovado
        ? "Essa ação remove os dados do aluno permanentemente e não pode ser desfeita."
        : "O aluno será avisado de que o pedido foi rejeitado.",
      confirmLabel: aprovado ? "Concluir exclusão" : "Rejeitar",
      danger: true,
      successMessage: aprovado ? "Exclusão concluída." : "Pedido de exclusão rejeitado.",
      async onConfirm() {
        await api.post(`/gestao/aprovacoes/exclusoes/${id}`, { aprovado });
        exclusoesQuery.reload();
      },
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Gestão" title="Aprovações" description="Analise pedidos de ajuste e substituição." />
      {dialog}

      <h2 className="mb-3 text-lg font-bold text-texto">Ajustes de horário</h2>
      {ajustesQuery.loading && <SkeletonCards cartoes={2} />}
      {ajustesQuery.error && <ErrorState message={ajustesQuery.error} onRetry={ajustesQuery.reload} />}
      {!ajustesQuery.loading && ajustesQuery.data?.ajustes.length === 0 && <EmptyState title="Nenhum pedido pendente." />}
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        {ajustesQuery.data?.ajustes.map((a, i) => (
          <Reveal key={a.id} index={i} as={Card}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Avatar name={a.requestedBy.name} size={32} />
                <h3 className="font-bold text-texto">{a.requestedBy.name}</h3>
              </div>
              <StatusBadge status="Aguardando" tone="aviso" />
            </div>
            <span className="mt-3 block text-xs font-bold uppercase tracking-wider text-destaque-texto">Ajuste de horário</span>
            <h2 className="mt-1.5 text-lg font-bold text-texto">{a.session.activity.name}</h2>
            {a.novoHorarioInicio && <p className="mt-1 text-sm text-texto-suave">Novo horário: {a.novoHorarioInicio}</p>}
            <div className="my-3 border-t border-borda" />
            <p className="text-sm text-texto-suave">{a.motivo}</p>
            <p className="mt-1 text-xs text-texto-suave">{formatDateTimeBr(a.createdAt)}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={() => decidirAjuste(a.id, true)}>
                Aprovar
              </Button>
              <Button size="sm" variant="danger" onClick={() => decidirAjuste(a.id, false)}>
                Recusar
              </Button>
            </div>
          </Reveal>
        ))}
      </div>

      <h2 className="mb-3 text-lg font-bold text-texto">Substituições</h2>
      {substituicoesQuery.loading && <SkeletonCards cartoes={2} />}
      {substituicoesQuery.error && <ErrorState message={substituicoesQuery.error} onRetry={substituicoesQuery.reload} />}
      {!substituicoesQuery.loading && substituicoesQuery.data?.substituicoes.length === 0 && <EmptyState title="Nenhum pedido pendente." />}
      <div className="grid gap-4 sm:grid-cols-2">
        {substituicoesQuery.data?.substituicoes.map((s, i) => (
          <Reveal key={s.id} index={i} as={Card}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Avatar name={s.requestedBy.name} size={32} />
                <h3 className="font-bold text-texto">{s.requestedBy.name}</h3>
              </div>
              <StatusBadge status="Aguardando" tone="aviso" />
            </div>
            <span className="mt-3 block text-xs font-bold uppercase tracking-wider text-destaque-texto">Substituição de aula</span>
            <h2 className="mt-1.5 text-lg font-bold text-texto">{s.session.activity.name}</h2>
            <p className="mt-1 text-sm text-texto-suave">Substituto: {s.substituteTeacher.name}</p>
            <div className="my-3 border-t border-borda" />
            <p className="text-sm text-texto-suave">{s.motivo}</p>
            <p className="mt-1 text-xs text-texto-suave">{formatDateTimeBr(s.createdAt)}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={() => decidirSubstituicao(s.id, true)}>
                Aprovar
              </Button>
              <Button size="sm" variant="danger" onClick={() => decidirSubstituicao(s.id, false)}>
                Recusar
              </Button>
            </div>
          </Reveal>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold text-texto">Pedidos de exclusão de dados (LGPD)</h2>
      {exclusoesQuery.loading && <SkeletonCards cartoes={2} />}
      {exclusoesQuery.error && <ErrorState message={exclusoesQuery.error} onRetry={exclusoesQuery.reload} />}
      {!exclusoesQuery.loading && exclusoesQuery.data?.pedidos.length === 0 && <EmptyState title="Nenhum pedido pendente." />}
      <div className="grid gap-4 sm:grid-cols-2">
        {exclusoesQuery.data?.pedidos.map((p, i) => (
          <Reveal key={p.id} index={i} as={Card}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Avatar name={p.member.name} size={32} />
                <h3 className="font-bold text-texto">{p.member.name}</h3>
              </div>
              <StatusBadge status="Aguardando" tone="aviso" />
            </div>
            <span className="mt-3 block text-xs font-bold uppercase tracking-wider text-destaque-texto">Exclusão de conta</span>
            <p className="mt-1.5 text-sm text-texto-suave">{p.member.email}</p>
            <div className="my-3 border-t border-borda" />
            <p className="text-sm text-texto-suave">{p.motivo || "Sem motivo informado."}</p>
            <p className="mt-1 text-xs text-texto-suave">{formatDateTimeBr(p.createdAt)}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={() => decidirExclusao(p.id, true)}>
                Concluir exclusão
              </Button>
              <Button size="sm" variant="danger" onClick={() => decidirExclusao(p.id, false)}>
                Rejeitar
              </Button>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
