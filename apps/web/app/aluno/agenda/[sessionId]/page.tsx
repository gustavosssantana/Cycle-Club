"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { api, ApiError } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { triggerBlobDownload } from "../../../../lib/api";
import { MODALIDADE_LABEL, nomeDaAula } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import { Alert, EmptyState, ErrorState } from "../../../../components/ui/Feedback";
import { Skeleton } from "../../../../components/ui/Skeleton";
import { Field, Input } from "../../../../components/ui/Input";
import { Modal } from "../../../../components/ui/Modal";
import { useConfirm } from "../../../../components/ui/ConfirmDialog";
import { useToast } from "../../../../components/ui/Toast";
import { BikeGrid, BikeGridLegend } from "../../../../components/ui/BikeGrid";
import { Confetti } from "../../../../components/ui/Confetti";
import { Sparks } from "../../../../components/ui/BrushTitle";
import { FundoStudio } from "../../../../components/ui/FundoStudio";

interface SessaoDaAgenda {
  sessionId: string;
  modalidade: string;
  atividade: string;
  professor: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  capacidade: number;
  ocupadas: number;
  tema?: string;
}

interface RoomSpot {
  number: number;
  row: number;
  col: number;
  status: "LIVRE" | "OCUPADA" | "MANUTENCAO" | "PROFESSOR";
  minha: boolean;
  favorita: boolean;
  isProfessorSpot: boolean;
}

interface Historico {
  bookingId: string;
  data: string;
  status: string;
  horasAteAula: number | null;
}

export default function SessaoDetalhePage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const toast = useToast();

  const sessionId = params.sessionId;

  // PLANOS.md item 0: a página busca a própria aula pelo id — nunca mais
  // depende de parâmetro vindo de outra tela (link direto, favorito ou
  // atualização de página sem isso mostravam "null" em tudo).
  const sessaoQuery = useApiData(() => api.get<SessaoDaAgenda>(`/aluno/agenda/${sessionId}`), [sessionId]);
  const modalidade = sessaoQuery.data?.modalidade ?? "";
  const isBike = modalidade === "BIKE";

  const [spotEscolhida, setSpotEscolhida] = useState<number | undefined>();
  const [modalAmigo, setModalAmigo] = useState(false);
  const [modalRepetir, setModalRepetir] = useState(false);
  const [reservando, setReservando] = useState(false);
  const [entrandoNaFila, setEntrandoNaFila] = useState(false);
  // REDESIGN.md: "botão vira carregando e depois um check animado; tela de
  // sucesso com confete leve (uma vez, curto)".
  const [confirmado, setConfirmado] = useState(false);
  // REDESIGN.md: "bike que ficou ocupada por outra pessoa (conflito) treme
  // e fica roxa, com o aviso 'Essa bike acabou de ser ocupada'".
  const [bikeEmConflito, setBikeEmConflito] = useState<number | undefined>();

  const mapaQuery = useApiData(
    () => (isBike ? api.get<{ capacidade: number; ocupadas: number; spots: RoomSpot[] }>(`/aluno/agenda/${sessionId}/mapa-sala`) : Promise.resolve(null)),
    [sessionId, isBike],
  );

  const historicoQuery = useApiData(
    () => api.get<{ historico: Historico[]; cancellationHours: number }>("/aluno/historico"),
    [sessionId],
  );

  // Pré-seleciona a bike favorita do aluno, se ela estiver livre (seção 6.1.4 do CLAUDE.md).
  useEffect(() => {
    if (spotEscolhida !== undefined || !mapaQuery.data) return;
    const favorita = mapaQuery.data.spots.find((s) => s.favorita && s.status === "LIVRE");
    if (favorita) setSpotEscolhida(favorita.number);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapaQuery.data]);

  const minhaReserva = historicoQuery.data?.historico.find(
    (h) => h.bookingId && h.status === "RESERVADA" && h.data === (sessaoQuery.data?.data ?? ""),
  );

  // Só mostra "Entrar na lista de espera" quando a aula está de fato lotada
  // (seção 6.1.7 do CLAUDE.md: "entra na fila quando lota") — para bike usa
  // a ocupação ao vivo do mapa da sala; para as demais modalidades (sem
  // mapa de bikes) usa a capacidade/ocupação que a agenda já calculou.
  const lotada = isBike
    ? Boolean(mapaQuery.data && mapaQuery.data.ocupadas >= mapaQuery.data.capacidade)
    : Boolean(sessaoQuery.data && sessaoQuery.data.ocupadas >= sessaoQuery.data.capacidade);

  async function reservar() {
    setReservando(true);
    try {
      await api.post("/aluno/reservas", { sessionId, spotNumber: spotEscolhida });
      toast.show("Reserva confirmada! Chegue 15 min antes. Adicione ao seu calendário com o botão abaixo.", "sucesso");
      setConfirmado(true);
      setTimeout(() => setConfirmado(false), 1400);
      mapaQuery.reload();
      historicoQuery.reload();
    } catch (err) {
      const mensagem = err instanceof ApiError ? err.message : "Não foi possível reservar.";
      toast.show(mensagem, "erro");
      // "bike acabou de ser ocupada" (traduzirErroDoEvo, booking.service.ts)
      // — treme a bike escolhida e limpa a seleção pra escolher outra.
      if (/ocupada/i.test(mensagem) && spotEscolhida) {
        setBikeEmConflito(spotEscolhida);
        setSpotEscolhida(undefined);
        mapaQuery.reload();
        setTimeout(() => setBikeEmConflito(undefined), 500);
      }
    } finally {
      setReservando(false);
    }
  }

  async function entrarListaEspera() {
    setEntrandoNaFila(true);
    try {
      const resultado = await api.post<{ posicao: number }>(`/aluno/agenda/${sessionId}/lista-espera`);
      toast.show(`Você entrou na lista de espera na posição ${resultado.posicao}. Avisaremos por e-mail se abrir vaga.`, "sucesso");
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível entrar na lista de espera.", "erro");
    } finally {
      setEntrandoNaFila(false);
    }
  }

  function cancelar(bookingId: string) {
    // Regra contextual de cancelamento (EVO-CLIENTE.md, item 5): mostra pro
    // aluno, antes de confirmar, se ele vai ou não perder o crédito — em
    // vez de um aviso genérico.
    const reserva = historicoQuery.data?.historico.find((h) => h.bookingId === bookingId);
    const cancellationHours = historicoQuery.data?.cancellationHours;
    const description =
      reserva?.horasAteAula != null && cancellationHours != null
        ? reserva.horasAteAula >= cancellationHours
          ? "Cancelando agora você recebe o crédito de volta."
          : `Faltam menos de ${cancellationHours}h para a aula: o crédito não será devolvido.`
        : "Se for fora do prazo de cancelamento, você pode perder o crédito usado.";

    confirm({
      title: "Cancelar reserva?",
      description,
      confirmLabel: "Cancelar reserva",
      danger: true,
      async onConfirm() {
        const resultado = await api.post<{ creditoDevolvido: boolean }>(`/aluno/reservas/${bookingId}/cancelar`, {});
        toast.show(
          resultado.creditoDevolvido ? "Reserva cancelada e crédito devolvido." : "Reserva cancelada (fora do prazo, sem devolução de crédito).",
          "sucesso",
        );
        mapaQuery.reload();
        historicoQuery.reload();
      },
    });
  }

  async function baixarIcs(bookingId: string) {
    const blob = await api.download(`/aluno/reservas/${bookingId}/ics`);
    triggerBlobDownload(blob, "aula-cycle-club.ics");
  }

  const spots = mapaQuery.data?.spots ?? [];
  const minhaSpot = spots.find((s) => s.minha)?.number;

  if (sessaoQuery.loading) {
    return (
      <div>
        <Skeleton className="mb-6 h-20 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  // Aula inexistente (link direto quebrado, id errado, aula de outra
  // unidade) — estado vazio, nunca "null" na tela (PLANOS.md item 0).
  if (sessaoQuery.error || !sessaoQuery.data) {
    return (
      <div>
        <PageHeader eyebrow="Seu ritmo, sua evolução" title="Aula" />
        <EmptyState
          title="Aula não encontrada"
          description="Essa aula não existe mais, ou o link usado está incorreto."
        />
        <Button variant="ghost" className="mt-6" onClick={() => router.push("/aluno")}>
          ← Voltar para a agenda
        </Button>
      </div>
    );
  }

  return (
    <div className="relative">
      <FundoStudio variante="discreta" />
      <PageHeader
        eyebrow="Seu ritmo, sua evolução"
        title={nomeDaAula(sessaoQuery.data)}
        description={`${MODALIDADE_LABEL[modalidade] ?? modalidade} · ${sessaoQuery.data.horaInicio} – ${sessaoQuery.data.horaFim} · Professor(a) ${sessaoQuery.data.professor}`}
      />

      <div className={isBike ? "grid gap-5 lg:grid-cols-[1fr_380px]" : "grid gap-5"}>
        {isBike && (
          // min-w-0: sem isso, o item de grid não encolhe abaixo da largura
          // intrínseca do mapa de bikes — o scroll lateral do BikeGrid
          // nunca entraria em ação e a PÁGINA TODA ganharia scroll
          // horizontal no celular (MELHORIAS.md Fase 4, achado real).
          <Card className="min-w-0 !p-3 sm:!p-6">
            <h2 className="mb-5 flex items-center gap-2 px-2 text-sm font-bold text-texto sm:px-0">Escolha sua bike</h2>
            {mapaQuery.loading && <Skeleton className="h-72 w-full" />}
            {mapaQuery.error && <ErrorState message={mapaQuery.error} onRetry={mapaQuery.reload} />}
            {mapaQuery.data && (
              <BikeGrid
                spots={spots.map((s) => ({ number: s.number, row: s.row, col: s.col, isProfessorSpot: s.isProfessorSpot }))}
                selectedBike={minhaSpot ?? spotEscolhida}
                occupiedBikes={spots.filter((s) => s.status === "OCUPADA" && !s.minha).map((s) => s.number)}
                maintenanceBikes={spots.filter((s) => s.status === "MANUTENCAO").map((s) => s.number)}
                favoriteBike={spots.find((s) => s.favorita)?.number}
                conflictBike={bikeEmConflito}
                onSelect={minhaReserva ? undefined : (n) => setSpotEscolhida(n)}
              />
            )}
            <BikeGridLegend />
          </Card>
        )}

        <Card className="relative flex flex-col gap-2.5 overflow-hidden">
          {confirmado && <Confetti />}
          <span className="text-xs font-bold uppercase tracking-wider text-destaque-texto">A energia começa com a escolha</span>
          {isBike &&
            (minhaSpot ?? spotEscolhida ? (
              <h2 className="font-display text-3xl leading-none text-texto motion-safe:animate-fade-up-in sm:text-4xl">
                Sua bike:{" "}
                <span className="text-destaque">{String(minhaSpot ?? spotEscolhida).padStart(2, "0")}</span>
                <Sparks className="ml-2 inline-block h-5 w-5 align-middle" />
              </h2>
            ) : (
              <h2 className="text-xl font-bold text-texto">Escolha uma bike no mapa</h2>
            ))}
          <div className="mt-2 flex flex-col gap-2.5">
            {minhaReserva ? (
              <>
                <Button variant="danger" className="w-full" onClick={() => cancelar(minhaReserva.bookingId)}>
                  Cancelar minha reserva
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => baixarIcs(minhaReserva.bookingId)}>
                  Adicionar ao calendário (.ics)
                </Button>
              </>
            ) : lotada ? (
              <Button variant="secondary" className="w-full" loading={entrandoNaFila} onClick={entrarListaEspera}>
                Entrar na lista de espera
              </Button>
            ) : confirmado ? (
              <Button disabled className="w-full motion-safe:animate-fade-up-in bg-[#8CDDA6] text-[#0c2615]">
                <Check className="h-4 w-4 motion-safe:animate-check-in" aria-hidden /> Reservado!
              </Button>
            ) : (
              <Button className="w-full" loading={reservando} onClick={reservar}>
                Confirmar reserva
              </Button>
            )}
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={() => setModalRepetir(true)}>
                Repetir toda semana
              </Button>
              <Button variant="secondary" onClick={() => setModalAmigo(true)}>
                Trazer um amigo
              </Button>
            </div>
          </div>
          {historicoQuery.data && (
            <p className="mt-1 text-xs text-texto-suave">
              {minhaReserva
                ? minhaReserva.horasAteAula != null && minhaReserva.horasAteAula >= historicoQuery.data.cancellationHours
                  ? `Cancelando agora você recebe o crédito de volta (prazo: ${historicoQuery.data.cancellationHours}h antes da aula).`
                  : `Faltam menos de ${historicoQuery.data.cancellationHours}h para a aula: cancelar agora não devolve o crédito.`
                : `Cancelamento grátis até ${historicoQuery.data.cancellationHours}h antes da aula.`}
            </p>
          )}
        </Card>
      </div>

      <ModalTrazerAmigo
        open={modalAmigo}
        sessionId={sessionId}
        onClose={() => setModalAmigo(false)}
        onSuccess={() => {
          toast.show("Convite enviado! Seu amigo vai receber um e-mail de confirmação.", "sucesso");
          setModalAmigo(false);
        }}
      />
      <ModalRepetirReserva
        open={modalRepetir}
        sessionId={sessionId}
        onClose={() => setModalRepetir(false)}
        onSuccess={(texto) => {
          toast.show(texto, "sucesso");
          setModalRepetir(false);
        }}
      />
      {dialog}

      <Button variant="ghost" className="mt-6" onClick={() => router.back()}>
        ← Voltar para a agenda
      </Button>
    </div>
  );
}

function ModalTrazerAmigo({
  open,
  sessionId,
  onClose,
  onSuccess,
}: {
  open: boolean;
  sessionId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post(`/aluno/agenda/${sessionId}/trazer-amigo`, { nomeConvidado: nome, emailConvidado: email, telefoneConvidado: telefone });
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível convidar seu amigo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} title="Trazer um amigo" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Nome do convidado">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </Field>
        <Field label="E-mail do convidado">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Telefone do convidado">
          <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} required />
        </Field>
        <Button type="submit" loading={loading}>
          Enviar convite
        </Button>
      </form>
    </Modal>
  );
}

function ModalRepetirReserva({
  open,
  sessionId,
  onClose,
  onSuccess,
}: {
  open: boolean;
  sessionId: string;
  onClose: () => void;
  onSuccess: (mensagem: string) => void;
}) {
  const [semanas, setSemanas] = useState(4);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const resultado = await api.post<{ resultados: Array<{ semana: number; status: string }> }>("/aluno/reservas/repetir", {
        sessionId,
        semanas,
      });
      const reservadas = resultado.resultados.filter((r) => r.status === "RESERVADA").length;
      onSuccess(`${reservadas} de ${semanas} semana(s) reservada(s). As demais estavam lotadas ou sem aula correspondente.`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível repetir a reserva.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} title="Repetir reserva" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Por quantas semanas?" hint="Reservamos o mesmo horário todas as semanas, pulando as que estiverem lotadas.">
          <Input type="number" min={1} max={12} value={semanas} onChange={(e) => setSemanas(Number(e.target.value))} required />
        </Field>
        <Button type="submit" loading={loading}>
          Repetir
        </Button>
      </form>
    </Modal>
  );
}
