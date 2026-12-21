"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, ApiError } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { Check, Clock, Music, Ticket, X } from "lucide-react";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import { Avatar } from "../../../../components/ui/Avatar";
import { Field, Input } from "../../../../components/ui/Input";
import { Badge, ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonList } from "../../../../components/ui/Skeleton";
import { useToast } from "../../../../components/ui/Toast";
import { useCountUp } from "../../../../lib/motion";
import { Reveal } from "../../../../components/ui/Reveal";
import { Confetti } from "../../../../components/ui/Confetti";
import { FundoStudio } from "../../../../components/ui/FundoStudio";
import { QrCheckIn } from "../../../../components/professor/QrCheckIn";
import clsx from "clsx";

interface Aluno {
  bookingId: string;
  memberId: string | null;
  nome: string;
  spotNumber: number | null;
  status: string;
  novato: boolean;
  aniversarioHoje: boolean;
  marcoHoje: number | null;
}

export default function TurmaDetalhePage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const { data, loading, error, reload } = useApiData(
    () => api.get<{ alunos: Aluno[]; tema: string; playlistUrl: string }>(`/professor/turmas/${sessionId}/alunos`),
    [sessionId],
  );

  const toast = useToast();
  const [marcando, setMarcando] = useState<string | null>(null);
  // Atualização otimista (MELHORIAS.md Fase 3): o botão muda de cor na hora
  // do toque, sem esperar o vai-e-volta da rede — o professor costuma marcar
  // vários alunos em sequência rápida, numa aula ao vivo. Em caso de erro,
  // a marcação otimista é desfeita e some sozinha; em caso de sucesso, ela
  // já bate com o que o `reload()` traz, então não precisa ser limpa.
  const [overrides, setOverrides] = useState<Record<string, "PRESENTE" | "FALTA">>({});
  // REDESIGN-3.md item 9: "mostre um indicador visível 'Salvo ✓' a cada
  // toque" — o salvamento já era automático (otimista), só faltava deixar
  // claro pro professor que aquele toque específico já foi pro servidor.
  const [salvoRecente, setSalvoRecente] = useState<Set<string>>(new Set());
  const [tema, setTema] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");
  // REDESIGN-2.md, pedido extra C.10: "confete em forma de raio ao bater
  // uma conquista" — dispara no momento real em que o marco é detectado
  // (ao marcar presença), não numa tela estática depois.
  const [marcoConfete, setMarcoConfete] = useState(false);

  useEffect(() => {
    if (data) {
      setTema(data.tema);
      setPlaylistUrl(data.playlistUrl);
    }
  }, [data]);
  const [salvandoTema, setSalvandoTema] = useState(false);

  async function marcarPresenca(bookingId: string, status: "PRESENTE" | "FALTA") {
    setMarcando(bookingId);
    setOverrides((prev) => ({ ...prev, [bookingId]: status }));
    try {
      const resultado = await api.post<{ marco: number | null }>(`/professor/reservas/${bookingId}/presenca`, { status });
      if (resultado.marco) {
        toast.show(`🎉 Marco de ${resultado.marco}ª aula registrado!`, "sucesso");
        setMarcoConfete(true);
        setTimeout(() => setMarcoConfete(false), 1200);
      }
      setSalvoRecente((prev) => new Set(prev).add(bookingId));
      setTimeout(() => {
        setSalvoRecente((prev) => {
          const next = new Set(prev);
          next.delete(bookingId);
          return next;
        });
      }, 2500);
      reload();
    } catch (err) {
      setOverrides((prev) => {
        const { [bookingId]: _removida, ...resto } = prev;
        return resto;
      });
      toast.show(err instanceof ApiError ? err.message : "Não foi possível marcar.", "erro");
    } finally {
      setMarcando(null);
    }
  }

  async function salvarTema(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoTema(true);
    try {
      await api.put(`/professor/turmas/${sessionId}/tema`, { tema: tema || undefined, playlistUrl: playlistUrl || undefined });
      toast.show("Tema e playlist salvos.", "sucesso");
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível salvar.", "erro");
    } finally {
      setSalvandoTema(false);
    }
  }

  return (
    <div className="relative pb-24 lg:pb-20">
      <FundoStudio variante="discreta" />
      {marcoConfete && <Confetti formato="raio" />}
      <PageHeader
        eyebrow="Professor"
        title="Lista da aula ao vivo"
        action={
          <div className="flex flex-wrap gap-2">
            <QrCheckIn
              sessionId={sessionId}
              onCheckIn={(_nome, marco) => {
                if (marco) {
                  setMarcoConfete(true);
                  setTimeout(() => setMarcoConfete(false), 1200);
                }
                reload();
              }}
            />
            <Button variant="secondary" size="sm" onClick={() => router.push(`/professor/ajustes?sessionId=${sessionId}`)}>
              Pedir ajuste
            </Button>
            <Button variant="secondary" size="sm" onClick={() => router.push(`/professor/substituicoes?sessionId=${sessionId}`)}>
              Pedir substituição
            </Button>
          </div>
        }
      />

      {loading && <SkeletonList linhas={5} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.alunos.length === 0 && <EmptyState title="Nenhum aluno reservado nessa aula." />}

      {data && data.alunos.length > 0 && <ResumoDaTurma alunos={data.alunos} overrides={overrides} />}
      {data && data.alunos.length > 0 && <ResumoFixoNoRodape alunos={data.alunos} overrides={overrides} />}

      {data && data.alunos.length > 0 && (
      <Card>
        {data?.alunos.map((aluno, i) => {
          const status = overrides[aluno.bookingId] ?? aluno.status;
          return (
          <Reveal
            key={aluno.bookingId}
            index={i}
            stepMs={30}
            as="div"
            className="flex flex-wrap items-center gap-3.5 border-b border-borda py-4 first:pt-0 last:border-0 last:pb-0"
          >
            <Avatar name={aluno.nome} />
            <div className="flex-1">
              <p className="font-bold text-texto">
                {aluno.spotNumber ? `Bike ${String(aluno.spotNumber).padStart(2, "0")} · ` : ""}
                {aluno.nome}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {aluno.novato && <Badge tone="aviso">Novato</Badge>}
                {aluno.aniversarioHoje && <Badge tone="aviso">🎂 Aniversário hoje</Badge>}
                {aluno.marcoHoje && <Badge tone="aviso">Marco: {aluno.marcoHoje}ª aula</Badge>}
              </div>
            </div>
            {salvoRecente.has(aluno.bookingId) && (
              <span className="flex items-center gap-1 text-xs font-bold text-sucesso motion-safe:animate-fade-up-in">
                <Check className="h-3.5 w-3.5" aria-hidden /> Salvo
              </span>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                aria-label={`Marcar presença de ${aluno.nome}`}
                aria-pressed={status === "PRESENTE"}
                disabled={marcando === aluno.bookingId}
                onClick={() => marcarPresenca(aluno.bookingId, "PRESENTE")}
                className={clsx(
                  "flex min-h-touch min-w-touch items-center justify-center rounded-control border transition",
                  status === "PRESENTE" ? "border-sucesso bg-sucesso/20 text-sucesso" : "border-borda text-texto-suave",
                )}
              >
                <Check className={clsx("h-5 w-5", status === "PRESENTE" && "motion-safe:animate-check-in")} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Marcar falta de ${aluno.nome}`}
                aria-pressed={status === "FALTA"}
                disabled={marcando === aluno.bookingId}
                onClick={() => marcarPresenca(aluno.bookingId, "FALTA")}
                className={clsx(
                  "flex min-h-touch min-w-touch items-center justify-center rounded-control border transition",
                  status === "FALTA" ? "border-perigo bg-perigo/20 text-perigo" : "border-borda text-texto-suave",
                )}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </Reveal>
          );
        })}
      </Card>
      )}

      <Card className="mt-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-texto">
          <Music className="h-5 w-5 text-destaque" aria-hidden /> Tema e playlist da aula
        </h2>
        <form onSubmit={salvarTema} className="flex flex-col gap-3">
          <Field label="Tema">
            <Input value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Ex.: Rock Night" />
          </Field>
          <Field label="Link da playlist">
            <Input value={playlistUrl} onChange={(e) => setPlaylistUrl(e.target.value)} placeholder="https://..." />
          </Field>
          <Button type="submit" loading={salvandoTema} className="self-start">
            Salvar tema e playlist
          </Button>
        </form>
      </Card>
    </div>
  );
}

/** REDESIGN.md: "card 'Resumo da turma' (reservados/18, presentes, pendentes)" — contador anima ao mudar. */
function ResumoDaTurma({ alunos, overrides }: { alunos: Aluno[]; overrides: Partial<Record<string, "PRESENTE" | "FALTA">> }) {
  const presentes = alunos.filter((a) => (overrides[a.bookingId] ?? a.status) === "PRESENTE").length;
  const pendentes = alunos.filter((a) => (overrides[a.bookingId] ?? a.status) === "RESERVADA").length;
  const reservados = useCountUp(alunos.length, 500);
  const contadorPresentes = useCountUp(presentes, 400);
  const contadorPendentes = useCountUp(pendentes, 400);

  return (
    <Card className="mb-5 flex flex-wrap gap-5">
      <h2 className="w-full text-sm font-bold uppercase tracking-wide text-texto-suave">Resumo da turma</h2>
      <div className="flex items-center gap-2">
        <Ticket className="h-5 w-5 text-destaque" aria-hidden />
        <span className="text-lg font-bold text-texto">{reservados}</span>
        <span className="text-xs text-texto-suave">reservados</span>
      </div>
      <div className="flex items-center gap-2">
        <Check className="h-5 w-5 text-sucesso" aria-hidden />
        <span className="text-lg font-bold text-texto">{contadorPresentes}</span>
        <span className="text-xs text-texto-suave">presentes</span>
      </div>
      <div className="flex items-center gap-2">
        <Clock className="h-5 w-5 text-realce" aria-hidden />
        <span className="text-lg font-bold text-texto">{contadorPendentes}</span>
        <span className="text-xs text-texto-suave">pendentes</span>
      </div>
    </Card>
  );
}

/**
 * REDESIGN-3.md item 9: "um resumo fixo no rodapé, pro professor ter
 * certeza de que salvou" — igual ao `ResumoDaTurma` do topo (mesmos 3
 * números), só que sempre visível enquanto rola a lista, sem precisar
 * voltar pro topo da página pra conferir. Fica acima da barra inferior de
 * navegação no celular (que já ocupa o rodapé) e acima da borda da tela no
 * desktop (onde não tem barra inferior).
 */
function ResumoFixoNoRodape({ alunos, overrides }: { alunos: Aluno[]; overrides: Partial<Record<string, "PRESENTE" | "FALTA">> }) {
  const presentes = alunos.filter((a) => (overrides[a.bookingId] ?? a.status) === "PRESENTE").length;
  const pendentes = alunos.filter((a) => (overrides[a.bookingId] ?? a.status) === "RESERVADA").length;

  return (
    <div className="fixed inset-x-0 bottom-16 z-10 flex justify-center px-4 lg:bottom-4 lg:left-[238px] lg:px-10">
      <div className="flex items-center gap-5 rounded-control border border-borda bg-base-elevated/95 px-5 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl">
        <span className="flex items-center gap-1.5 text-sm">
          <Ticket className="h-4 w-4 text-destaque" aria-hidden />
          <strong className="text-texto">{alunos.length}</strong>
          <span className="text-texto-suave">reservados</span>
        </span>
        <span className="flex items-center gap-1.5 text-sm">
          <Check className="h-4 w-4 text-sucesso" aria-hidden />
          <strong className="text-texto">{presentes}</strong>
          <span className="text-texto-suave">presentes</span>
        </span>
        <span className="flex items-center gap-1.5 text-sm">
          <Clock className="h-4 w-4 text-realce" aria-hidden />
          <strong className="text-texto">{pendentes}</strong>
          <span className="text-texto-suave">pendentes</span>
        </span>
      </div>
    </div>
  );
}
