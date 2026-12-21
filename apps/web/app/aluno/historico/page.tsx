"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ApiError, triggerBlobDownload } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr, STATUS_RESERVA_LABEL } from "../../../lib/format";
import { Bike as BikeIcon, CalendarPlus, Clock, Star } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Modal } from "../../../components/ui/Modal";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";
import { SlidingTabs } from "../../../components/ui/SlidingTabs";
import { useConfirm } from "../../../components/ui/ConfirmDialog";

interface HistoricoItem {
  bookingId: string;
  data: string;
  hora: string;
  atividade: string;
  modalidade: string;
  professor: string;
  status: string;
  avaliado: boolean;
  bike: number | null;
  horasAteAula: number | null;
}

interface HistoricoResponse {
  historico: HistoricoItem[];
  cancellationHours: number;
  temMais: boolean;
}

export default function HistoricoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<HistoricoResponse>("/aluno/historico"));
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [aba, setAba] = useState<"proximas" | "historico">("proximas");
  const [avaliar, setAvaliar] = useState<HistoricoItem | null>(null);
  const [verReserva, setVerReserva] = useState<HistoricoItem | null>(null);
  const [itensExtras, setItensExtras] = useState<HistoricoItem[]>([]);
  const [pagina, setPagina] = useState(1);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);

  // Nova 1ª página chegou (carga inicial, ou depois de avaliar/recarregar) — reseta a paginação.
  useEffect(() => {
    if (data) {
      setItensExtras([]);
      setPagina(1);
      setTemMais(data.temMais);
    }
  }, [data]);

  async function carregarMais() {
    setCarregandoMais(true);
    try {
      const proxima = pagina + 1;
      const resultado = await api.get<HistoricoResponse>(`/aluno/historico?pagina=${proxima}`);
      setItensExtras((prev) => [...prev, ...resultado.historico]);
      setPagina(proxima);
      setTemMais(resultado.temMais);
    } finally {
      setCarregandoMais(false);
    }
  }

  const todos = useMemo(() => [...(data?.historico ?? []), ...itensExtras], [data, itensExtras]);
  // REDESIGN-2.md item 6: "abas Próximas/Histórico" (referência 07/08) — a
  // mesma lista de sempre, só separada pelo que já aconteceu ou não.
  const proximas = useMemo(() => todos.filter((h) => h.status === "RESERVADA" && h.horasAteAula != null), [todos]);
  const historico = useMemo(() => todos.filter((h) => !(h.status === "RESERVADA" && h.horasAteAula != null)), [todos]);
  const listaAtual = aba === "proximas" ? proximas : historico;

  async function baixarIcs(bookingId: string) {
    const blob = await api.download(`/aluno/reservas/${bookingId}/ics`);
    triggerBlobDownload(blob, "aula-cycle-club.ics");
  }

  function cancelar(item: HistoricoItem) {
    const description =
      item.horasAteAula != null && data
        ? item.horasAteAula >= data.cancellationHours
          ? "Cancelando agora você recebe o crédito de volta."
          : `Faltam menos de ${data.cancellationHours}h para a aula: o crédito não será devolvido.`
        : "Se for fora do prazo de cancelamento, você pode perder o crédito usado.";

    confirm({
      title: "Cancelar reserva?",
      description,
      confirmLabel: "Cancelar reserva",
      danger: true,
      async onConfirm() {
        const resultado = await api.post<{ creditoDevolvido: boolean }>(`/aluno/reservas/${item.bookingId}/cancelar`, {});
        toast.show(
          resultado.creditoDevolvido ? "Reserva cancelada e crédito devolvido." : "Reserva cancelada (fora do prazo, sem devolução de crédito).",
          "sucesso",
        );
        setVerReserva(null);
        reload();
      },
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Minhas reservas" description="Acompanhe e gerencie suas aulas no Cycle Club Overall." />
      {dialog}

      <div className="mb-5 max-w-sm">
        <SlidingTabs
          tabs={[
            { value: "proximas", label: `Próximas (${proximas.length})` },
            { value: "historico", label: "Histórico" },
          ]}
          active={aba}
          onChange={setAba}
        />
      </div>

      {loading && <SkeletonList />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && listaAtual.length === 0 && (
        <EmptyState
          illustration="bike"
          title={aba === "proximas" ? "Nenhuma reserva futura — bora pedalar?" : "Nenhuma aula no histórico ainda."}
          description={aba === "proximas" ? "Vá até a agenda e escolha sua próxima aula." : undefined}
        />
      )}

      <div className="flex flex-col gap-3">
        {listaAtual.map((item, i) => (
          <Reveal key={item.bookingId} index={i} as={Card} className="flex flex-wrap items-center justify-between gap-3" stepMs={30}>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-destaque/15 text-destaque">
                <BikeIcon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="font-bold text-texto">{item.atividade}</p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-texto-suave">
                  <span>{formatDateBr(item.data)} às {item.hora}</span>
                  <span>· Professor(a) {item.professor}</span>
                  {item.bike && <span>· Bike {String(item.bike).padStart(2, "0")}</span>}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {aba === "proximas" ? (
                <>
                  <StatusBadge status="Confirmada" tone="sucesso" />
                  <Button variant="secondary" size="sm" onClick={() => setVerReserva(item)}>
                    Ver reserva
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => cancelar(item)}>
                    Cancelar reserva
                  </Button>
                </>
              ) : (
                <>
                  <StatusBadge status={STATUS_RESERVA_LABEL[item.status] ?? item.status} />
                  <Button variant="secondary" size="sm" onClick={() => baixarIcs(item.bookingId)}>
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden /> .ics
                  </Button>
                  {item.status === "PRESENTE" && !item.avaliado && (
                    <Button size="sm" onClick={() => setAvaliar(item)}>
                      <Star className="h-3.5 w-3.5" aria-hidden />
                      Avaliar
                    </Button>
                  )}
                  {item.avaliado && <StatusBadge status="Avaliada" tone="sucesso" />}
                </>
              )}
            </div>
          </Reveal>
        ))}
      </div>

      {aba === "historico" && temMais && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" loading={carregandoMais} onClick={carregarMais}>
            Carregar mais
          </Button>
        </div>
      )}

      {data && (
        <Alert tone="neutral">
          <span className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0" aria-hidden /> Cancelamento grátis até {data.cancellationHours}h antes do início da aula.
          </span>
        </Alert>
      )}

      <Modal open={Boolean(verReserva)} title={verReserva?.atividade ?? "Reserva"} onClose={() => setVerReserva(null)}>
        {verReserva && (
          <div className="flex flex-col gap-3 text-sm text-texto">
            <p>
              {formatDateBr(verReserva.data)} às {verReserva.hora} · Professor(a) {verReserva.professor}
            </p>
            {verReserva.bike && <p>Bike reservada: {String(verReserva.bike).padStart(2, "0")}</p>}
            <p className="text-texto-suave">Chegue 15 min antes. Cancelamento grátis até {data?.cancellationHours}h antes da aula.</p>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={() => baixarIcs(verReserva.bookingId)}>
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden /> Adicionar ao calendário
              </Button>
              <Button variant="danger" onClick={() => cancelar(verReserva)}>
                Cancelar reserva
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ModalAvaliar
        item={avaliar}
        onClose={() => setAvaliar(null)}
        onSuccess={() => {
          toast.show("Avaliação enviada. Obrigado!", "sucesso");
          setAvaliar(null);
          reload();
        }}
      />
    </div>
  );
}

function ModalAvaliar({ item, onClose, onSuccess }: { item: HistoricoItem | null; onClose: () => void; onSuccess: () => void }) {
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;
    setErro(null);
    setLoading(true);
    try {
      await api.post(`/aluno/reservas/${item.bookingId}/avaliar`, { nota, comentario: comentario || undefined });
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar a avaliação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={Boolean(item)} title={`Avaliar ${item?.atividade ?? ""}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <div className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setNota(n)} className="text-2xl" aria-label={`${n} estrelas`}>
              {n <= nota ? "★" : "☆"}
            </button>
          ))}
        </div>
        <textarea
          placeholder="Comentário (opcional)"
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          className="min-h-20 w-full rounded-md border border-borda bg-base px-3 py-2 text-sm text-texto placeholder:text-texto-suave focus:border-destaque focus:outline-none"
        />
        <Button type="submit" loading={loading}>
          Enviar avaliação
        </Button>
      </form>
    </Modal>
  );
}
